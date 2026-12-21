# Provider connection methods

Sourced from each provider's own developer documentation (2026-11). Credentials
are entered by the customer; this system stores them server-side. "Live check"
means Test & save can confirm the keys; "Manual" means store + confirm with a real
transaction.

## Live-verifiable

### Stripe — live check
- Keys: **Secret key** `sk_live_…` (or restricted `rk_live_…`) + **Webhook signing secret** `whsec_…` (+ optional publishable `pk_live_…`).
- Get them: dashboard.stripe.com → Developers → API keys / Webhooks (Test mode OFF for real payments).
- Webhook: register the system URL; events `checkout.session.completed`, `…async_payment_succeeded`, `…async_payment_failed`, `…expired`.
- Auth: `Authorization: Bearer <secret>`. Docs: https://dashboard.stripe.com/apikeys

### Square — live check
- Keys: **Production Access token**, **Location ID**, Application ID, optional **Webhook signature key**.
- Get them: developer.squareup.com/apps → Production → Credentials / Locations / Webhooks.
- Auth: `Authorization: Bearer <accessToken>` + `Square-Version`. Docs: https://developer.squareup.com/apps

### PayPal — live check
- Keys: **Client ID** + **Secret** (Live REST app).
- Get them: developer.paypal.com → Apps & Credentials → Live.
- Auth: HTTP Basic `clientId:secret`, `grant_type=client_credentials`. Docs: https://developer.paypal.com/dashboard/applications/live

### Airwallex — live check
- Keys: **Client ID** + **API key**.
- Get them: airwallex.com → Account settings → Developer → API keys (key shown once).
- Auth: `x-client-id` + `x-api-key` headers → POST `/api/v1/authentication/login` (token valid 30 min). Docs: https://www.airwallex.com/docs/api/authentication/api_access_token/login

### Pin Payments — live check
- Keys: **Secret API key** (+ publishable). Live and test keys differ.
- Get them: dashboard.pinpayments.com → Account → API keys.
- Auth: HTTP Basic `secretKey:` . Hosts: api.pinpayments.com (live), test-api.pinpayments.com (test). Docs: https://pinpayments.com/docs/api

### Afterpay / Cash App Afterpay — live check
- Keys: **Merchant ID** + **Secret key** (per region/currency; AU).
- Get them: Afterpay merchant portal / account manager.
- Auth: HTTP Basic `merchantId:secretKey` (+ User-Agent); confirm via `GET /v2/configuration`. Docs: https://developers.cash.app/afterpay

## Manual (store + confirm by transaction)

### eWAY (Rapid API) — AU
- Keys: **Rapid API key** + **Password** + **Client Side Encryption (CSE) key**. MYeWAY → Settings → API Key. HTTP Basic (key=user, password=pass). Live/sandbox separate. Docs: https://eway.io/api-v3/

### Tyro (eCommerce / Pay Online) — AU
- Keys: **Merchant ID** + **integration password** (API user created in the Tyro eCommerce back office). Tyro.js (pay.connect.tyro.com) returns a single-use token your server charges. Request via Tyro Connect / integrationsupport@tyro.com. Docs: https://docs.connect.tyro.com/app/apis/pay-online

### Pinch Payments — AU
- Keys: **Application ID** + **Secret key** (shown once) + **Publishable key**. Free developer account → portal → API Keys. Supports webhooks. Docs: https://docs.getpinch.com.au/

### Zeller — AU
- Keys: **API key** — access is partner-gated via the Zeller partnerships team (Developer Suite). Zeller Invoices is a no-code online-payment alternative. Docs: https://www.myzeller.com/au/developer-suite

### Smartpay (Smartpay Fuse) — AU/NZ
- Keys: **Merchant ID** + **API key ID** + **Shared secret** (gateway back office). Hosted pages / hosted fields (Flex Microform) / REST API. Enable with Smartpay. Docs: https://www.smartpay.com.au/

### MYOB PayBy (Online Invoice Payments) — AU
- No API key. Enable in MYOB Business → Sales settings → Payments; choose the deposit bank account. Invoices then show “Pay now”. Status-only connector. Docs: https://www.myob.com/au/support/myob-business/sales/receiving-payments/online-invoice-payments

### CommBank (BPOINT) — AU
- Keys: **Merchant number** + **Biller code** + **API username** + **API password** (dedicated API user in the BPOINT Merchant Back Office; Base64 Authorization header). Note: CommBank is migrating gateways during 2026; BPOINT is closed to new customers. Docs: https://www.bpoint.com.au/developers/v2/

### NAB (NAB Transact) — AU
- Keys: **Client/Merchant ID** (e.g. `ABC0010`) + **Transaction password** (differ from portal login). Direct Post / SecureXML to transact.nab.com.au. Docs: https://www.nab.com.au/business/payments-and-merchants/ecommerce-and-online-payments/nab-transact

### ANZ (ANZ Worldline) — AU
- Keys: **Gateway Merchant ID** + **API password**. HTTP Basic: user `merchant.<MerchantID>`, password = API password. Operations enabled by ANZ Worldline support (MIGS/Mastercard gateway). Docs: https://anzworldline.gateway.mastercard.com/api/documentation/

### Westpac (PayWay REST) — AU
- Keys: **Merchant ID** + **Publishable API key** + **Secret API key** (PayWay portal → Settings → REST API Keys). REST base api.payway.com.au/rest/v1, HTTP Basic with the Secret key; the trusted frame uses the Publishable key. OnlinePay additionally supports webhooks; keys expire every 12 months. Docs: https://www.payway.com.au/docs/rest.html
