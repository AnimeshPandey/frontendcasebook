import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { MESSAGES, SANDBOX, deliver } = await import('../../src/assets/js/demos/the-weather-widget-that-paid-a-bill.js');

// the host the page shows is the host tested
const page = readFileSync(new URL('../../src/cases/the-weather-widget-that-paid-a-bill/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>').find((part) => part.startsWith('export function createHost')).split('</code></pre>')[0]
  .replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const { createHost } = await import(`data:text/javascript,${encodeURIComponent(code)}`);

test('routing by tool name lets the weather widget pay', () => {
  assert.deepEqual(deliver('cross', false), { ran: true, server: 'bank' });
  assert.deepEqual(deliver('cross', true), { ran: false, server: null });
  for (const key of Object.keys(MESSAGES)) {
    if (key !== 'cross') assert.deepEqual(deliver(key, false), deliver(key, true), key);
  }
});

test('the host runs a call only on the server of the frame that sent it', async () => {
  const ran = [];
  const host = createHost(SANDBOX, async (server, name) => (ran.push(`${server}:${name}`), 'ok'));
  const bank = {};
  const weather = {};
  host.register(bank, 'bank', ['pay_bill']);
  host.register(weather, 'weather', ['get_forecast']);
  const call = (source, name, origin = SANDBOX) => host.handle({ source, origin, data: { id: 1, method: 'tools/call', params: { name } } });

  assert.equal((await call(bank, 'pay_bill')).result, 'ok');
  assert.equal((await call(weather, 'pay_bill')).error.code, -32602);
  assert.equal((await call(weather, 'toString')).error.code, -32602);
  assert.equal(await call({}, 'pay_bill'), null);
  assert.equal(await call(bank, 'pay_bill', 'https://ads.example'), null);
  assert.equal(await host.handle({ source: bank, origin: SANDBOX, data: null }), null);
  assert.equal(await host.handle({ source: bank, origin: SANDBOX, data: { method: 'tools/call', params: { name: 'pay_bill' } } }), null);
  const broken = createHost(SANDBOX, async () => { throw new Error('secret detail'); });
  broken.register(bank, 'bank', ['pay_bill']);
  const failed = await broken.handle({ source: bank, origin: SANDBOX, data: { id: 2, method: 'tools/call', params: { name: 'pay_bill' } } });
  assert.deepEqual(failed.error, { code: -32603, message: 'The tool failed.' });
  host.forget(bank);
  assert.equal(await call(bank, 'pay_bill'), null);
  assert.deepEqual(ran, ['bank:pay_bill']);
});
