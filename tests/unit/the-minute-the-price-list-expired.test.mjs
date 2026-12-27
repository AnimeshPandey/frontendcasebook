import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { expire } = await import('../../src/assets/js/demos/the-minute-the-price-list-expired.js');

const page = readFileSync(new URL('../../src/cases/the-minute-the-price-list-expired/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};
const counted = () => {
  const load = async (key) => {
    load.calls += 1;
    await new Promise((resolve) => setImmediate(resolve));
    return `${key}:${load.calls}`;
  };
  load.calls = 0;
  return load;
};
const many = (get) => Promise.all(Array.from({ length: 50 }, () => get('prices')));

test('without sharing, every miss on the page code starts a load', async () => {
  const load = counted();
  await many((await shown('cacheWithoutSharing'))(load, 1000));
  assert.equal(load.calls, 50);
});

test('the fixed page code loads once, then serves from the cache until it expires', async () => {
  const load = counted();
  let time = 0;
  const get = (await shown('cacheWithOneLoad'))(load, 1000, () => time);
  await many(get);
  await get('prices');
  assert.equal(load.calls, 1);
  time = 1001;
  await many(get);
  assert.equal(load.calls, 2);
});

test('a load that throws at once does not stay in the map', async () => {
  let calls = 0;
  const get = (await shown('cacheWithOneLoad'))(() => {
    calls += 1;
    if (calls === 1) throw new Error('down');
    return 'ok';
  }, 1000);
  await assert.rejects(get('prices'), /down/);
  assert.equal(await get('prices'), 'ok');
});

test('the demo counts one build when shared and one each when not', () => {
  assert.equal(expire({ people: 300, share: false }).builds, 300);
  assert.equal(expire({ people: 300, share: true }).builds, 1);
  assert.equal(expire({ people: 30, share: true, fails: true }).failed, 30);
});
