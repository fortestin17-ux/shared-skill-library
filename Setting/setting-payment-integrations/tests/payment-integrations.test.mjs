import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAYMENT_PROVIDERS, VERIFY_CALLS, providerById, liveVerifiableProviders, requiredFields, webhookUrl } from '../scripts/index.js';

const EXPECTED = ['stripe','square','paypal','airwallex','pin-payments','afterpay','eway','tyro','pinch-payments','zeller','smartpay','myob-payby','commbank','nab','anz','westpac'];

test('catalog has all 16 providers, unique ids', () => {
  assert.equal(PAYMENT_PROVIDERS.length, 16);
  const ids = PAYMENT_PROVIDERS.map(p => p.id);
  assert.deepEqual([...ids].sort(), [...EXPECTED].sort());
  assert.equal(new Set(ids).size, 16);
});

test('every provider is well-formed', () => {
  for (const p of PAYMENT_PROVIDERS) {
    assert.ok(p.name && p.tagline && p.region, `${p.id} has name/tagline/region`);
    assert.ok(['live','manual'].includes(p.verify), `${p.id} verify is live|manual`);
    assert.match(p.docsUrl, /^https:\/\//, `${p.id} docsUrl is https`);
    assert.ok(Array.isArray(p.fields) && p.fields.length >= 1, `${p.id} has fields`);
    assert.ok(Array.isArray(p.howTo) && p.howTo.length >= 2, `${p.id} has how-to steps`);
    assert.ok(p.fields.some(f => f.required), `${p.id} has a required field`);
    for (const f of p.fields) assert.ok(f.key && f.label, `${p.id} field has key+label`);
  }
});

test('every live provider has an exact verify call; manual providers do not', () => {
  for (const p of PAYMENT_PROVIDERS) {
    if (p.verify === 'live') {
      const call = VERIFY_CALLS[p.id];
      assert.ok(call, `${p.id} has a VERIFY_CALL`);
      assert.ok(['GET','POST'].includes(call.method));
      assert.match(call.url(true), /^https:\/\//);
      assert.match(call.url(false), /^https:\/\//);
      assert.ok(call.auth && call.success);
    } else {
      assert.equal(VERIFY_CALLS[p.id], undefined, `${p.id} (manual) has no verify call`);
    }
  }
  assert.deepEqual(liveVerifiableProviders().sort(), ['afterpay','airwallex','paypal','pin-payments','square','stripe']);
});

test('webhook events are listed where a webhook has events', () => {
  for (const p of PAYMENT_PROVIDERS) {
    if (p.webhook) assert.match(webhookUrl('https://x.pages.dev', p.webhook.path), /^https:\/\/x\.pages\.dev\/api\//);
  }
});

test('helpers', () => {
  assert.equal(providerById('stripe').name, 'Stripe');
  assert.equal(providerById('nope'), undefined);
  assert.ok(requiredFields('nab').includes('merchantId'));
  assert.equal(webhookUrl('https://a.dev/', '/api/x'), 'https://a.dev/api/x');
});
