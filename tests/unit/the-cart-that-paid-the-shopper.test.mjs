import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { CALLS, PRICES, runCall } = await import('../../src/assets/js/demos/the-cart-that-paid-the-shopper.js');

// the function the page shows is the function tested
const page = readFileSync(new URL('../../src/cases/the-cart-that-paid-the-shopper/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>').find((part) => part.startsWith('export function addToCart')).split('</code></pre>')[0]
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const { addToCart } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test('trusting the schema breaks the order for every bad call', () => {
  assert.deepEqual(Object.keys(CALLS).filter((key) => !runCall(key, false).sane), ['minus', 'text', 'limit', 'unknown']);
  assert.equal(runCall('minus', false).total, 16);
  assert.equal(runCall('text', false).cart.mug, '12');
  assert.ok(Number.isNaN(runCall('unknown', false).total));
});

test('checking refuses the bad calls and keeps the ordinary one', () => {
  for (const key of Object.keys(CALLS)) {
    const run = runCall(key, true);
    assert.ok(run.sane, key);
    assert.equal(run.reply.ok, key === 'more', key);
  }
});

test('the function on the page refuses bad input and limits the line, not the call', () => {
  const cart = { mug: 1 };
  for (const bad of [undefined, {}, { sku: 'toString', quantity: 1 }, { sku: 'mug', quantity: -3 }, { sku: 'mug', quantity: '2' }, { sku: 'mug', quantity: 1.5 }, { sku: 'mug', quantity: 6 }, { sku: 'mug', quantity: Infinity }]) {
    assert.match(addToCart(bad, cart, PRICES), /^Not added/, JSON.stringify(bad));
  }
  assert.deepEqual(cart, { mug: 1 });
  assert.equal(addToCart({ sku: 'mug', quantity: 4 }, cart, PRICES), 'Added 4. The cart now has 5.');
  assert.equal(addToCart({ sku: 'mug', quantity: 1 }, cart, PRICES), 'Not added. The limit is 5 and the cart has 5.');
  assert.equal(addToCart({ sku: 'teapot', quantity: 1 }, cart, PRICES), 'Added 1. The cart now has 1.');
});
