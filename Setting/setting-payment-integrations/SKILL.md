---
name: setting-payment-integrations
description: Port Settings › Integrations › Payment providers — a self-service panel where each customer connects their OWN payment account (16 providers: Stripe, Square, PayPal, Tyro, eWAY, Airwallex, Pin Payments, Pinch Payments, Zeller, Afterpay, Smartpay, MYOB PayBy, CommBank, NAB, ANZ, Westpac). Each provider card shows accurate How-to-connect steps, the correct credential fields, the webhook/callback URL, and a "Test & save" that runs a real read-only credential check for providers with a safe endpoint (Stripe, PayPal, Square, Airwallex, Pin, Afterpay) and an honest "Saved — verify by transaction" for the rest. Secrets are stored server-side (RLS-locked table + admin-only SECURITY DEFINER RPCs) and never returned to the browser. Use when building a multi-provider payment-connection setting, a server-verified API-key panel, or a BYO-gateway onboarding screen.
---

# Settings › Integrations › Payment providers

The customer (the venue owner) connects their own payment account. This skill
ships the provider catalog, the connection UI shape, the live-verification calls,
and the server-side secret-storage model.

## 1. The rule

**The browser never holds a privileged secret, and the UI never fabricates a
connection.**

- Secret fields are entered once, sent over HTTPS, and stored **server-side**. They
  are never read back — the field shows *“Leave blank to keep the saved value.”*
- A provider is marked **Connected** only when a real API call authenticated.
  Providers without a safe one-click check are marked **Saved — verify by
  transaction**. We never show a green “Connected” we did not confirm (the
  project’s Zero-Hallucination rule).

## 2. Catalog (16 providers)

`scripts/index.js` exports `PAYMENT_PROVIDERS` — each has `id, name, tagline,
region, verify ('live'|'manual'), docsUrl, webhook?, fields[], howTo[], note?`.

| Provider | Region | Verify | Key credentials |
|---|---|---|---|
| Stripe | Global | live | Secret key (sk/rk) + webhook signing secret |
| Square | Global | live | Access token + Location ID + webhook signature key |
| PayPal | Global | live | Client ID + Secret |
| Airwallex | Global/AU | live | Client ID + API key |
| Pin Payments | AU | live | Secret API key + publishable key |
| Afterpay | AU/Global | live | Merchant ID + Secret key |
| eWAY | AU | manual | Rapid API key + password + CSE key |
| Tyro (eCommerce) | AU | manual | Merchant ID + integration password |
| Pinch Payments | AU | manual | Application ID + Secret + publishable key |
| Zeller | AU | manual | API key (partner-gated) |
| Smartpay | AU/NZ | manual | Merchant ID + API key ID + shared secret |
| MYOB PayBy | AU | manual | Enabled inside MYOB Business (no API key) |
| CommBank | AU | manual | Merchant number + biller code + API user/pass (BPOINT) |
| NAB | AU | manual | Client/Merchant ID (ABC0010) + transaction password |
| ANZ | AU | manual | Gateway Merchant ID + API password (Worldline/MIGS) |
| Westpac | AU | manual | Merchant ID + publishable key + secret key (PayWay) |

Full, sourced per-provider connection methods: [`reference/providers.md`](reference/providers.md).

## 3. Live verification

`scripts/index.js` exports `VERIFY_CALLS` — the exact read-only call per live
provider (method, URL by live/test, auth, what a success means). The server
endpoint makes the call with the keys the owner just entered and reports
`connected` / `invalid` / `error`; it stores nothing. See
[`reference/verification.md`](reference/verification.md).

## 4. Server-side storage

Two concerns, one table, admin-only:

- `payment_integrations_*` has **RLS enabled with no policies** — REST/anon/
  authenticated cannot touch it directly.
- All access goes through **SECURITY DEFINER RPCs** gated to the org’s super admin:
  `list_*` (returns config + status + a `secret_set` flag, **never the secret**),
  `save_*` (upsert; a null/empty secret keeps the stored one), `remove_*`.

See [`reference/security.md`](reference/security.md) for the DDL shape.

## 5. UI shape

One collapsible card per provider: header (name · region · tagline + status badge);
expanded → **How to connect** (ordered steps + docs link), **Webhook URL**
(read-only, copy button, event list), the credential **fields** (secret =
password input), **Enabled** / **Test mode** toggles, the last status detail, and
**Test & save** + **Remove saved keys**. A global **Simulated payment** toggle sits
below (lets a guest confirm without paying — testing only).

## 6. API (`scripts/index.js`)

| Member | Notes |
|---|---|
| `PAYMENT_PROVIDERS` | the 16-provider catalog |
| `VERIFY_CALLS` | the read-only credential check per live provider |
| `providerById(id)` | one provider |
| `liveVerifiableProviders()` | ids whose keys verify live |
| `requiredFields(id)` | required field keys for a provider |
| `webhookUrl(origin, path)` | the merchant-facing webhook/callback URL |
