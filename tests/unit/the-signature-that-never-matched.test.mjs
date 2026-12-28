import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, timingSafeEqual } from 'node:crypto';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play, SPACED, COMPACT } = await import('../../src/assets/js/demos/the-signature-that-never-matched.js');

const page = readFileSync(new URL('../../src/cases/the-signature-that-never-matched/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  const plain = code.replaceAll('&lt;', '<').replaceAll('&amp;', '&');
  return (await import(`data:text/javascript,${encodeURIComponent(plain)}`))[name];
};

const tools = {
  sign: (text) => createHmac('sha256', 'whsec').update(text).digest('hex'),
  same: (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)),
};
const deliver = (body, time = 1000) => ({ time: String(time), signature: tools.sign(`${time}.${body}`) });

test('the handler on the page rejects a real delivery and accepts a compact one', async () => {
  const receive = await shown('receiveBroken');
  assert.equal(receive(SPACED, deliver(SPACED), tools), null);
  assert.equal(receive(COMPACT, deliver(COMPACT), tools).id, 'evt_1');
});

test('the fixed handler verifies the raw body and the age', async () => {
  const receive = await shown('receive');
  assert.equal(receive(SPACED, deliver(SPACED), tools, 1002).id, 'evt_1');
  assert.equal(receive(SPACED, deliver(SPACED), tools, 4600), null);
  assert.equal(receive(COMPACT, deliver(SPACED), tools, 1002), null);
  assert.equal(receive(SPACED, { time: 'soon', signature: tools.sign(`soon.${SPACED}`) }, tools, 1002), null);
});

test('the demo matches the handlers', () => {
  assert.equal(play({ raw: false }).accepted, false);
  assert.equal(play({ raw: false, compact: true }).accepted, true);
  assert.equal(play({ raw: false, compact: true, late: true }).accepted, true);
  assert.equal(play({ raw: true }).accepted, true);
  assert.equal(play({ raw: true, late: true }).accepted, false);
});
