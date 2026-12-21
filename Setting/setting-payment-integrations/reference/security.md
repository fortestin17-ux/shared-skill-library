# Server-side secret storage

The browser must never be able to read a stored secret. The reference system uses
one table and admin-only RPCs (Postgres / Supabase).

```sql
create table payment_integrations_<sys> (
  organisation_id uuid not null references organisations_<sys> on delete cascade,
  provider_id text not null,
  config jsonb not null default '{}',   -- non-secret fields + enabled + test_mode
  secret jsonb not null default '{}',   -- secret fields, never exposed to the client
  status text not null default 'not_configured'
    check (status in ('not_configured','connected','saved','invalid','error')),
  status_detail text,
  last_tested_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (organisation_id, provider_id)
);

alter table payment_integrations_<sys> enable row level security;
-- No policies on purpose: direct REST/anon/authenticated access is denied.
```

All access is through `SECURITY DEFINER` functions gated to the org's **super
admin** (`is_payment_admin_<sys>` checks `role = 'super_admin'`):

- `list_payment_integrations_<sys>()` → `provider_id, config, status, status_detail,
  last_tested_at, secret_set` — **returns the boolean `secret_set`, never the
  secret**.
- `save_payment_integration_<sys>(p_provider, p_config, p_secret, p_status,
  p_detail)` → upsert. If `p_secret` is null/`{}`, the stored secret is kept
  (merge: `existing || p_secret`), so a config-only edit never wipes keys.
- `remove_payment_integration_<sys>(p_provider)` → delete.

The live-verification endpoint receives the secret from the form over HTTPS to run
its one read-only check; it does not read the stored table and does not persist.
Re-testing a saved connection re-enters the secret (matching "Leave blank to keep
the saved value" for config-only saves).

Why no service role in the function: keeping the live check keyed on the
freshly-entered secret avoids binding a service-role key to the web function and
avoids ever returning a stored secret to a browser.
