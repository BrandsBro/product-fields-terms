import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

const baseUrl = process.argv[2] || 'http://127.0.0.1:3000';
const secret = process.env.SHOPIFY_API_SECRET;
assert(secret, 'SHOPIFY_API_SECRET is required');
const body = JSON.stringify({ added: [], updated: [], removed: [] });
const signature = createHmac('sha256', secret).update(body).digest('base64');
const cases = [
  ['valid event', body, signature, 200],
  ['duplicate event', body, signature, 200],
  ['missing signature', body, null, 400],
  ['invalid signature', body, 'invalid', 401],
  ['tampered body', body + ' ', signature, 401],
];
let failures = 0;
for (const [name, payload, hmac, expected] of cases) {
  const headers = {
    'content-type': 'application/json',
    'shopify-topic': 'Order',
    'shopify-action': 'create',
    'shopify-handle': 'app-orders',
    'shopify-shop-domain': 'formly-install-check.myshopify.com',
    'shopify-api-version': 'unstable',
    'shopify-webhook-id': 'formly-install-check',
  };
  if (hmac) headers['shopify-hmac-sha256'] = hmac;
  const response = await fetch(new URL('/events/orders', baseUrl), {
    method: 'POST', headers, body: payload, redirect: 'manual',
  });
  const ok = response.status === expected;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: HTTP ${response.status} (expected ${expected})`);
  if (!ok) failures++;
}
const getResponse = await fetch(new URL('/events/orders', baseUrl));
const getOk = getResponse.status === 405;
console.log(`${getOk ? 'PASS' : 'FAIL'} non-POST request: HTTP ${getResponse.status} (expected 405)`);
if (!getOk) failures++;
process.exitCode = failures ? 1 : 0;
