# Live verification

Test & save POSTs `{ provider, mode: 'test'|'live', creds }` to a server endpoint
(`functions/api/payments/verify.ts` in the reference system). The endpoint makes a
single read-only call to the provider and returns
`{ ok, status: 'connected'|'invalid'|'error'|'saved', detail }`. It **stores
nothing** and never logs the secret. Only a clear success → `connected`; a 401 →
`invalid`; anything else → `error`. Providers without a safe check → `saved`.

`scripts/index.js` exports `VERIFY_CALLS` with the exact call per provider:

| Provider | Call | Auth | Success |
|---|---|---|---|
| Stripe | `GET https://api.stripe.com/v1/balance` | `Bearer secretKey` | 200 |
| PayPal | `POST {api-m[.sandbox].paypal.com}/v1/oauth2/token` | Basic `clientId:clientSecret`, `grant_type=client_credentials` | 200 + access_token |
| Square | `GET {connect.squareup[sandbox].com}/v2/locations` | `Bearer accessToken` + `Square-Version` | 200 |
| Airwallex | `POST {api[-demo].airwallex.com}/api/v1/authentication/login` | `x-client-id` + `x-api-key` | 200 + token |
| Pin Payments | `GET {[test-]api.pinpayments.com}/1/charges?per_page=1` | Basic `secretKey:` | 200 |
| Afterpay | `GET {global-api[-sandbox].afterpay.com}/v2/configuration` | Basic `merchantId:secretKey` + User-Agent | 200 |

`mode: 'test'` selects the sandbox host; `'live'` the production host.

The remaining providers (eWAY, Tyro, Pinch, Zeller, Smartpay, MYOB PayBy, CommBank,
NAB, ANZ, Westpac) have no safe public credential check — the endpoint validates
that the required fields are present and returns `saved`. The owner confirms them
with one small live transaction. This is deliberate: a bank gateway test often
needs a real authorisation, so a fabricated "connected" would be wrong.
