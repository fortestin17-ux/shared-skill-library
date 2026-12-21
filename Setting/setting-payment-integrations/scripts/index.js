// Setting — Payment Integrations: portable, framework-free catalog of the
// payment providers a booking/restaurant system lets each customer connect, plus
// the exact live-verification calls for the providers that expose a safe
// credential check. No keys live here — this only describes HOW to connect.
//
// Connection details were taken from each provider's own developer documentation
// (2026-11). Where a provider has no safe public credential test (most banks),
// `verify` is "manual": store the keys and confirm with a real transaction —
// never claim a false "connected".

/** @typedef {{key:string,label:string,secret?:boolean,required?:boolean,help?:string,placeholder?:string}} ProviderField */
/** @typedef {{id:string,name:string,tagline:string,region:string,verify:'live'|'manual',docsUrl:string,webhook?:{path:string,events?:string[],label?:string},fields:ProviderField[],howTo:string[],note?:string}} PaymentProvider */

/** @type {PaymentProvider[]} */
export const PAYMENT_PROVIDERS = [
  { id: 'stripe', name: 'Stripe', tagline: 'Card payments on the booking page', region: 'Global', verify: 'live', docsUrl: 'https://dashboard.stripe.com/apikeys',
    webhook: { path: '/api/payments/webhook/stripe', events: ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'checkout.session.expired'] },
    fields: [ { key: 'secretKey', label: 'Secret key (sk_live_… or rk_live_…)', secret: true, required: true }, { key: 'webhookSigningSecret', label: 'Webhook signing secret (whsec_…)', secret: true }, { key: 'publishableKey', label: 'Publishable key (pk_live_…)' } ],
    howTo: ['Turn Test mode OFF in the Stripe dashboard.', 'Developers → API keys → copy the Secret key (sk_live_… or a restricted rk_live_…).', 'Developers → Webhooks → add the webhook URL, tick the four events, copy the Signing secret (whsec_…).'] },
  { id: 'square', name: 'Square', tagline: 'Card payments and Square ecosystem', region: 'Global', verify: 'live', docsUrl: 'https://developer.squareup.com/apps',
    webhook: { path: '/api/payments/webhook/square', events: ['payment.updated', 'refund.updated'] },
    fields: [ { key: 'accessToken', label: 'Access token (production)', secret: true, required: true }, { key: 'locationId', label: 'Location ID', required: true }, { key: 'applicationId', label: 'Application ID' }, { key: 'webhookSignatureKey', label: 'Webhook signature key', secret: true } ],
    howTo: ['developer.squareup.com/apps → switch to Production.', 'Credentials → copy the Production Access token + Application ID; Locations → copy the Location ID.', 'Webhooks → add the webhook URL, subscribe to payment.updated and refund.updated, copy the Signature key.'] },
  { id: 'paypal', name: 'PayPal', tagline: 'PayPal and card checkout', region: 'Global', verify: 'live', docsUrl: 'https://developer.paypal.com/dashboard/applications/live',
    webhook: { path: '/api/payments/webhook/paypal', events: ['CHECKOUT.ORDER.APPROVED', 'PAYMENT.CAPTURE.COMPLETED', 'PAYMENT.CAPTURE.DENIED'] },
    fields: [ { key: 'clientId', label: 'Client ID (live)', required: true }, { key: 'clientSecret', label: 'Secret (live)', secret: true, required: true } ],
    howTo: ['developer.paypal.com → Apps & Credentials → Live → open/create an app.', 'Copy the Client ID and Secret.', 'Add the webhook URL under the app’s Webhooks for the order/capture events.'] },
  { id: 'airwallex', name: 'Airwallex', tagline: 'Cards, wallets and local methods', region: 'Global / AU', verify: 'live', docsUrl: 'https://www.airwallex.com/app/account/apiKeys',
    webhook: { path: '/api/payments/webhook/airwallex', events: ['payment_intent.succeeded', 'payment_intent.failed', 'refund.succeeded'] },
    fields: [ { key: 'clientId', label: 'Client ID', required: true }, { key: 'apiKey', label: 'API key', secret: true, required: true } ],
    howTo: ['Account settings → Developer → API keys.', 'Copy the Client ID and create an API key (shown once).', 'Developer → Webhooks → add the webhook URL for payment_intent events.'] },
  { id: 'pin-payments', name: 'Pin Payments', tagline: 'Australian card payments', region: 'Australia', verify: 'live', docsUrl: 'https://dashboard.pinpayments.com/account/keys',
    webhook: { path: '/api/payments/webhook/pin-payments', events: ['charge.succeeded', 'charge.refunded'] },
    fields: [ { key: 'secretKey', label: 'Secret API key', secret: true, required: true }, { key: 'publishableKey', label: 'Publishable API key' } ],
    howTo: ['dashboard.pinpayments.com → Account → API keys.', 'Copy the Secret and Publishable keys (live vs test are separate).', 'Webhooks → add the webhook URL for charge.succeeded and charge.refunded.'] },
  { id: 'afterpay', name: 'Afterpay', tagline: 'Buy now, pay later', region: 'AU / Global', verify: 'live', docsUrl: 'https://developers.cash.app/afterpay',
    fields: [ { key: 'merchantId', label: 'Merchant ID', required: true }, { key: 'secretKey', label: 'Secret key', secret: true, required: true } ],
    howTo: ['Open the Afterpay / Cash App Afterpay merchant portal for your region (AU).', 'Copy the Merchant ID and Secret key (valid only for their region/currency).'],
    note: 'HTTP Basic (Merchant ID : Secret key); confirms via GET /v2/configuration.' },
  { id: 'eway', name: 'eWAY', tagline: 'Australian card gateway (Rapid API)', region: 'Australia', verify: 'manual', docsUrl: 'https://eway.io/api-v3/',
    fields: [ { key: 'apiKey', label: 'Rapid API key', secret: true, required: true }, { key: 'apiPassword', label: 'Rapid API password', secret: true, required: true }, { key: 'clientSideEncryptionKey', label: 'Client Side Encryption key' } ],
    howTo: ['MYeWAY → Settings → API Key.', 'Copy the Rapid API key, Password and Client Side Encryption key (live/sandbox separate).', 'Rapid API uses HTTP Basic (key = username, password = password).'],
    note: 'No safe one-click key test; status stays "saved" until a real transaction.' },
  { id: 'tyro', name: 'Tyro (eCommerce)', tagline: 'Tyro online card payments', region: 'Australia', verify: 'manual', docsUrl: 'https://docs.connect.tyro.com/app/apis/pay-online',
    fields: [ { key: 'merchantId', label: 'Tyro eCommerce Merchant ID', required: true }, { key: 'integrationPassword', label: 'Integration password', secret: true, required: true }, { key: 'merchantOrigin', label: 'Allowed merchant origin' } ],
    howTo: ['Request Tyro eCommerce / Pay Online via Tyro Connect or integrationsupport@tyro.com.', 'Create an API user in the Tyro eCommerce back office; copy the Merchant ID + password.', 'Tyro.js (pay.connect.tyro.com) returns a single-use token your server charges.'],
    note: 'Credentials issued after onboarding; no public key test.' },
  { id: 'pinch-payments', name: 'Pinch Payments', tagline: 'Cards & direct debit (Australia)', region: 'Australia', verify: 'manual', docsUrl: 'https://docs.getpinch.com.au/',
    webhook: { path: '/api/payments/webhook/pinch-payments', events: ['payment.succeeded', 'payment.failed'] },
    fields: [ { key: 'applicationId', label: 'Application ID', required: true }, { key: 'secretKey', label: 'Secret key', secret: true, required: true, help: 'Shown once when generated.' }, { key: 'publishableKey', label: 'Publishable key' } ],
    howTo: ['Create a free developer account at getpinch.com.au → portal → API Keys.', 'Create an application; copy Application ID, Secret Key (once) and Publishable Key.', 'Add the webhook URL for the payment lifecycle events.'] },
  { id: 'zeller', name: 'Zeller', tagline: 'Zeller payments & invoices', region: 'Australia', verify: 'manual', docsUrl: 'https://www.myzeller.com/au/developer-suite',
    fields: [ { key: 'apiKey', label: 'Zeller API key', secret: true, required: true } ],
    howTo: ['Zeller API access is partner-gated — request it from the Zeller partnerships team.', 'Once approved, copy the API key from the Zeller Dashboard.', 'For no-code, Zeller Invoices accepts online payment without an integration.'],
    note: 'No public developer portal; access granted by Zeller partnerships.' },
  { id: 'smartpay', name: 'Smartpay', tagline: 'Smartpay online payments', region: 'AU / NZ', verify: 'manual', docsUrl: 'https://www.smartpay.com.au/',
    fields: [ { key: 'merchantId', label: 'Merchant ID', required: true }, { key: 'apiKeyId', label: 'API key ID', required: true }, { key: 'sharedSecret', label: 'Shared secret', secret: true, required: true } ],
    howTo: ['Ask Smartpay to enable online payments (Smartpay Fuse) for your account.', 'Create an API key in the gateway back office; copy Merchant ID, API key ID, Shared secret.', 'Smartpay Fuse supports hosted pages, hosted fields and a REST API.'],
    note: 'Provisioned per merchant; no public key test.' },
  { id: 'myob-payby', name: 'MYOB PayBy', tagline: 'Pay MYOB invoices online', region: 'Australia', verify: 'manual', docsUrl: 'https://www.myob.com/au/support/myob-business/sales/receiving-payments/online-invoice-payments',
    fields: [ { key: 'myobAccount', label: 'MYOB account / business name', required: true, help: 'Enabled inside MYOB Business, not with API keys.' } ],
    howTo: ['MYOB Business → Sales settings → Payments → turn on Online Invoice Payments; verify the business.', 'Choose the deposit bank account.', 'Invoices then show a “Pay now” option — no API key to paste.'],
    note: 'Configured inside MYOB Business (no public merchant API keys). Status-only connector.' },
  { id: 'commbank', name: 'CommBank', tagline: 'Commonwealth Bank online payments (BPOINT)', region: 'Australia', verify: 'manual', docsUrl: 'https://www.bpoint.com.au/developers/v2/',
    fields: [ { key: 'merchantNumber', label: 'Merchant number', required: true }, { key: 'billerCode', label: 'Biller code' }, { key: 'apiUsername', label: 'API username', required: true }, { key: 'apiPassword', label: 'API password', secret: true, required: true } ],
    howTo: ['In the BPOINT Merchant Back Office, an Admin/Manager creates a dedicated API user.', 'Copy Merchant number, Biller code, and the API user’s username/password.', 'Direct integration sends Base64 credentials in the Authorization header.'],
    note: 'CommBank migrating gateways during 2026; BPOINT closed to new customers. Existing facilities still use these keys.' },
  { id: 'nab', name: 'NAB', tagline: 'NAB Transact online gateway', region: 'Australia', verify: 'manual', docsUrl: 'https://www.nab.com.au/business/payments-and-merchants/ecommerce-and-online-payments/nab-transact',
    fields: [ { key: 'merchantId', label: 'NAB Client / Merchant ID', placeholder: 'ABC0010', required: true, help: 'Three-letter code + digits, e.g. ABC0010.' }, { key: 'transactionPassword', label: 'Transaction password', secret: true, required: true } ],
    howTo: ['Use your NAB Transact merchant account (API credentials ≠ portal login).', 'Copy the Client/Merchant ID (e.g. ABC0010) and the Transaction password from NAB.', 'NAB Transact (Direct Post / SecureXML) posts to transact.nab.com.au.'],
    note: 'Test credentials issued by NAB; no public key test.' },
  { id: 'anz', name: 'ANZ', tagline: 'ANZ Worldline payment gateway', region: 'Australia', verify: 'manual', docsUrl: 'https://anzworldline.gateway.mastercard.com/api/documentation/',
    fields: [ { key: 'merchantId', label: 'Gateway Merchant ID', required: true, help: 'Used as merchant.<MerchantID> in Basic auth.' }, { key: 'apiPassword', label: 'API password', secret: true, required: true } ],
    howTo: ['ANZ Worldline enables the operations on your merchant profile.', 'In Merchant Administration, create API credentials; copy the Gateway Merchant ID + API password.', 'HTTP Basic: user = merchant.<MerchantID>, password = API password.'],
    note: 'MIGS/Mastercard gateway; operations enabled by ANZ Worldline support.' },
  { id: 'westpac', name: 'Westpac', tagline: 'Westpac PayWay payment gateway', region: 'Australia', verify: 'manual', docsUrl: 'https://www.payway.com.au/docs/rest.html',
    webhook: { path: '/api/payments/webhook/westpac' },
    fields: [ { key: 'merchantId', label: 'PayWay Merchant ID', required: true }, { key: 'publishableApiKey', label: 'Publishable API key' }, { key: 'secretApiKey', label: 'Secret API key', secret: true, required: true } ],
    howTo: ['PayWay portal → Settings → REST API Keys.', 'Add a Publishable key + a Secret key; copy the Merchant ID from Merchants.', 'PayWay REST (api.payway.com.au/rest/v1) uses the Secret key for HTTP Basic; the trusted frame uses the Publishable key.'],
    note: 'PayWay REST. OnlinePay additionally supports webhooks; keys expire every 12 months.' },
];

// The exact read-only credential check for each live-verifiable provider. A
// successful call means the keys authenticate; anything else is reported as
// "could not verify" (never a fabricated "connected").
export const VERIFY_CALLS = {
  stripe: { method: 'GET', url: () => 'https://api.stripe.com/v1/balance', auth: 'Bearer secretKey', success: '200' },
  paypal: { method: 'POST', url: (live) => `${live ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com'}/v1/oauth2/token`, auth: 'Basic clientId:clientSecret, grant_type=client_credentials', success: '200 + access_token' },
  square: { method: 'GET', url: (live) => `${live ? 'https://connect.squareup.com' : 'https://connect.squareupsandbox.com'}/v2/locations`, auth: 'Bearer accessToken + Square-Version', success: '200' },
  airwallex: { method: 'POST', url: (live) => `${live ? 'https://api.airwallex.com' : 'https://api-demo.airwallex.com'}/api/v1/authentication/login`, auth: 'x-client-id + x-api-key headers', success: '200 + token' },
  'pin-payments': { method: 'GET', url: (live) => `${live ? 'https://api.pinpayments.com' : 'https://test-api.pinpayments.com'}/1/charges?per_page=1`, auth: 'Basic secretKey:', success: '200' },
  afterpay: { method: 'GET', url: (live) => `${live ? 'https://global-api.afterpay.com' : 'https://global-api-sandbox.afterpay.com'}/v2/configuration`, auth: 'Basic merchantId:secretKey + User-Agent', success: '200' },
};

export const providerById = (id) => PAYMENT_PROVIDERS.find((p) => p.id === id);
export const liveVerifiableProviders = () => PAYMENT_PROVIDERS.filter((p) => p.verify === 'live').map((p) => p.id);
export const webhookUrl = (origin, pathname) => `${String(origin).replace(/\/$/, '')}${pathname}`;
export const requiredFields = (id) => (providerById(id)?.fields || []).filter((f) => f.required).map((f) => f.key);
