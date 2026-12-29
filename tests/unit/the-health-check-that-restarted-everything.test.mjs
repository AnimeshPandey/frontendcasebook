import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-health-check-that-restarted-everything.js');

const page = readFileSync(new URL('../../src/cases/the-health-check-that-restarted-everything/index.njk', import.meta.url), 'utf8');
const shown = async (first) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${first}\\([\\s\\S]*?)</code></pre>`))[1];
  return import(`data:text/javascript,${encodeURIComponent(code)}`);
};
const within = (promise, ms) => Promise.race([Promise.resolve(promise), new Promise((resolve) => setTimeout(() => resolve('timed out'), ms))]);

test('the demo restarts every copy only when the check asks a slow database', () => {
  assert.deepEqual([play({ deep: true }).restarts, play({ deep: true }).down], [4, 30]);
  assert.equal(play({ deep: false }).restarts, 0);
  assert.equal(play({ deep: true, slow: false }).restarts, 0);
});

test('the first check on the page is late when the database is busy', async () => {
  const { health } = await shown('health');
  assert.equal(await within(health({ query: async () => {} }), 50), 200);
  assert.equal(await within(health({ query: () => new Promise(() => {}) }), 50), 'timed out');
});

test('the split checks answer without the database', async () => {
  const { live, ready } = await shown('live');
  assert.equal(live(), 200);
  assert.equal(ready({ done: false }), 503);
  assert.equal(ready({ done: true }), 200);
});
