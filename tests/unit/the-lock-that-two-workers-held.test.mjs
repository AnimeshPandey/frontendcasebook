import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-lock-that-two-workers-held.js');

const page = readFileSync(new URL('../../src/cases/the-lock-that-two-workers-held/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  const plain = code.replaceAll('&lt;', '<').replaceAll('&amp;', '&');
  return (await import(`data:text/javascript,${encodeURIComponent(plain)}`))[name];
};

// A lease that the test expires by hand. Each grant gets the next number.
function lease() {
  let held = false;
  let number = 0;
  return {
    take: async () => (held ? null : ((held = true), (number += 1))),
    expire: () => (held = false),
  };
}

async function oversleep(job) {
  const createStore = await shown('createStore');
  const lock = lease();
  const store = createStore();
  let wake;
  const slow = job(lock, store, () => new Promise((resolve) => (wake = resolve)));
  await new Promise(setImmediate);
  assert.equal(await job(lock, store, async () => 0), 'busy');
  lock.expire();
  assert.equal(await job(lock, store, async () => 120), 'written');
  wake(100);
  return { late: await slow, total: store.total };
}

test('the job on the page lets a late worker replace a newer total', async () => {
  assert.deepEqual(await oversleep(await shown('publishBroken')), { late: 'written', total: 100 });
});

test('the fixed job refuses the late worker', async () => {
  assert.deepEqual(await oversleep(await shown('publish')), { late: 'refused', total: 120 });
});

test('the demo matches the jobs', () => {
  assert.equal(play({ fenced: false }).total, 100);
  assert.deepEqual([play({ fenced: true }).total, play({ fenced: true }).refused], [120, true]);
  assert.equal(play({ fenced: false, pause: false }).total, 120);
  assert.equal(play({ fenced: true, pause: false }).refused, false);
});
