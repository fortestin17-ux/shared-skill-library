-- =============================================================================
--  auth-admin-transfer — bootstrap admin + transfer of the super-admin seat
--
--  A new system starts with owner@example.com as admin so testing never waits on
--  the client, and the admin page's System Settings can hand that seat to the
--  real owner.
--
--  Adapt the names to the project you are porting into, and keep one spelling per
--  system. The Globex shared project (your-project-ref) puts everything in
--  `public` with the system code as a suffix — profiles_f01, is_admin_f01, beside
--  profiles_c13 and is_admin_c13. A project of its own may use a schema instead.
--  Idempotent: safe to re-run.
-- =============================================================================

create extension if not exists citext;

-- -----------------------------------------------------------------------------
-- 1. Accounts
-- -----------------------------------------------------------------------------
create table if not exists app.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           citext      not null unique,
  username        citext      unique,
  display_name    text,
  role            text        not null default 'STAFF' check (role in ('ADMIN','MANAGER','STAFF')),
  is_super_admin  boolean     not null default false,
  is_active       boolean     not null default false,   -- signup is a request; an admin approves
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- THE invariant. All qualifying rows hold the value `true`, so uniqueness over the
-- partial index means at most one super admin can exist — enforced by the storage
-- engine, not by application code that a later refactor can quietly drop.
create unique index if not exists profiles_one_super_admin
  on app.profiles (is_super_admin) where is_super_admin;

alter table app.profiles enable row level security;
revoke all on app.profiles from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Config — which address bootstraps the seat
-- -----------------------------------------------------------------------------
create table if not exists app.app_settings (
  key        text primary key,
  value      jsonb       not null,
  updated_at timestamptz not null default now()
);

alter table app.app_settings enable row level security;
revoke all on app.app_settings from anon, authenticated;

insert into app.app_settings (key, value)
values ('bootstrap_admin_email', to_jsonb('owner@example.com'::text))
on conflict (key) do nothing;        -- never re-point the bootstrap on an existing system

-- -----------------------------------------------------------------------------
-- 3. Audit — a seat change is the single most sensitive act in the system
-- -----------------------------------------------------------------------------
create table if not exists app.admin_transfer_log (
  id              bigserial primary key,
  from_profile    uuid        references app.profiles (id) on delete set null,
  from_email      citext      not null,
  to_profile      uuid        references app.profiles (id) on delete set null,
  to_email        citext      not null,
  reason          text        not null default 'manual_transfer',
  performed_at    timestamptz not null default now()
);

alter table app.admin_transfer_log enable row level security;
revoke all on app.admin_transfer_log from anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4. Helpers (used by every other table's RLS policies)
-- -----------------------------------------------------------------------------
create or replace function app.is_super_admin() returns boolean
  language sql stable security definer set search_path = app, pg_temp as $$
  select exists (
    select 1 from app.profiles p
     where p.id = auth.uid() and p.is_active and p.is_super_admin
  );
$$;

create or replace function app.is_admin() returns boolean
  language sql stable security definer set search_path = app, pg_temp as $$
  select exists (
    select 1 from app.profiles p
     where p.id = auth.uid() and p.is_active and (p.is_super_admin or p.role = 'ADMIN')
  );
$$;

-- -----------------------------------------------------------------------------
-- 5. Bootstrap: the first sign-in of the configured address takes the empty seat
--
--    Self-limiting on purpose. The trigger only fires while NO super admin exists,
--    so once the seat is handed to the real owner this code can never take it back
--    — the development account cannot reclaim a live system.
-- -----------------------------------------------------------------------------
create or replace function app.claim_bootstrap_admin() returns trigger
  language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_bootstrap citext := (select value #>> '{}' from app.app_settings where key = 'bootstrap_admin_email');
begin
  if v_bootstrap is null then return new; end if;
  if new.email <> v_bootstrap then return new; end if;
  if exists (select 1 from app.profiles where is_super_admin) then return new; end if;

  new.is_super_admin := true;
  new.role           := 'ADMIN';
  new.is_active      := true;
  return new;
end $$;

drop trigger if exists profiles_claim_bootstrap_admin on app.profiles;
create trigger profiles_claim_bootstrap_admin
  before insert on app.profiles
  for each row execute function app.claim_bootstrap_admin();

-- -----------------------------------------------------------------------------
-- 6. Candidates offered in System Settings
-- -----------------------------------------------------------------------------
create or replace function app.list_admin_candidates()
  returns table (id uuid, email citext, display_name text, role text)
  language sql stable security definer set search_path = app, pg_temp as $$
  select p.id, p.email, coalesce(p.display_name, split_part(p.email::text, '@', 1)), p.role
    from app.profiles p
   where p.is_active
     and not p.is_super_admin
     and app.is_super_admin()      -- nobody but the seat holder may enumerate accounts here
   order by p.display_name nulls last, p.email;
$$;

-- -----------------------------------------------------------------------------
-- 7. The transfer — ONE transaction
--
--    Demote-then-promote as two client calls leaves the system with zero admins if
--    the second one fails, and there is then no account left that can repair it.
--    Order inside the function matters too: the old holder is cleared BEFORE the new
--    one is set, or profiles_one_super_admin rejects the second UPDATE.
-- -----------------------------------------------------------------------------
create or replace function app.transfer_super_admin(p_target_email text, p_confirm_email text)
  returns jsonb
  language plpgsql security definer set search_path = app, pg_temp as $$
declare
  v_from app.profiles;
  v_to   app.profiles;
  v_target citext := lower(btrim(coalesce(p_target_email, '')))::citext;
begin
  if auth.uid() is null then
    raise exception 'not_super_admin' using errcode = '28000';
  end if;

  -- FOR UPDATE on both rows: two admins pressing Transfer at the same moment are
  -- serialised, so the seat cannot be handed to two people in one instant.
  select * into v_from from app.profiles where id = auth.uid() for update;
  if not found or not v_from.is_active or not v_from.is_super_admin then
    raise exception 'not_super_admin' using errcode = '42501';
  end if;

  if v_target = '' then
    raise exception 'target_required' using errcode = '22023';
  end if;
  if lower(btrim(coalesce(p_confirm_email, '')))::citext <> v_target then
    raise exception 'confirmation_mismatch' using errcode = '22023';
  end if;

  select * into v_to from app.profiles where email = v_target for update;
  if not found then
    raise exception 'target_not_found' using errcode = 'P0002';
  end if;
  if v_to.id = v_from.id then
    raise exception 'target_is_self' using errcode = '22023';
  end if;
  if not v_to.is_active then
    raise exception 'target_inactive' using errcode = '42501';
  end if;

  -- Clear first, then set. The unique index is checked per statement.
  update app.profiles
     set is_super_admin = false, role = 'MANAGER', updated_at = now()
   where id = v_from.id;

  update app.profiles
     set is_super_admin = true, role = 'ADMIN', is_active = true, updated_at = now()
   where id = v_to.id;

  insert into app.admin_transfer_log (from_profile, from_email, to_profile, to_email)
  values (v_from.id, v_from.email, v_to.id, v_to.email);

  return jsonb_build_object(
    'ok', true,
    'from', v_from.email,
    'to', v_to.email,
    'at', now()
  );
end $$;

-- -----------------------------------------------------------------------------
-- 8. Grants — SECURITY DEFINER functions must not be callable by anon
-- -----------------------------------------------------------------------------
revoke all on function app.transfer_super_admin(text, text) from public, anon;
revoke all on function app.list_admin_candidates()           from public, anon;
grant execute on function app.transfer_super_admin(text, text) to authenticated;
grant execute on function app.list_admin_candidates()          to authenticated;
grant execute on function app.is_super_admin(), app.is_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- 9. RLS
-- -----------------------------------------------------------------------------
grant select on app.profiles to authenticated;

drop policy if exists profiles_read_self on app.profiles;
create policy profiles_read_self on app.profiles
  for select to authenticated using (id = auth.uid() or app.is_admin());

-- Admins may edit accounts, but `is_super_admin` is off limits to a direct UPDATE:
-- an admin who could set that column would simply promote themselves and the transfer
-- flow would be decoration. The column is written only by transfer_super_admin and the
-- bootstrap trigger, both SECURITY DEFINER — and a SECURITY DEFINER function runs as the
-- owner, so the guard below lets it through while blocking ordinary callers.
grant update on app.profiles to authenticated;

drop policy if exists profiles_admin_write on app.profiles;
create policy profiles_admin_write on app.profiles
  for update to authenticated using (app.is_admin()) with check (app.is_admin());

create or replace function app.guard_super_admin_column() returns trigger
  language plpgsql set search_path = app, pg_temp as $$
begin
  if new.is_super_admin is distinct from old.is_super_admin
     and current_user <> (select tableowner from pg_tables
                           where schemaname = 'app' and tablename = 'profiles')
  then
    raise exception 'is_super_admin is changed only by app.transfer_super_admin()'
      using errcode = '42501';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard_super_admin on app.profiles;
create trigger profiles_guard_super_admin
  before update on app.profiles
  for each row execute function app.guard_super_admin_column();

grant select on app.admin_transfer_log to authenticated;
drop policy if exists admin_log_read on app.admin_transfer_log;
create policy admin_log_read on app.admin_transfer_log
  for select to authenticated using (app.is_admin());

grant select on app.app_settings to authenticated;
drop policy if exists app_settings_read on app.app_settings;
create policy app_settings_read on app.app_settings
  for select to authenticated using (app.is_admin());
