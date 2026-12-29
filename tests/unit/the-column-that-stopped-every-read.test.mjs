import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-column-that-stopped-every-read.js');

const page = readFileSync(new URL('../../src/cases/the-column-that-stopped-every-read/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

// A connection whose ALTER is refused `busy` times before the table is free.
function client(busy, code = '55P03') {
  const sent = [];
  return {
    sent,
    query: async (sql) => {
      sent.push(sql);
      if (sql.startsWith('ALTER') && busy-- > 0) throw Object.assign(new Error('canceling statement due to lock timeout'), { code });
    },
  };
}

test('the demo keeps readers waiting only when the change waits without limit', () => {
  const worst = (options) => Math.max(...play(options).reads.map((read) => read.waited));
  assert.equal(worst({ limit: false }), 24);
  assert.equal(worst({ limit: true }), 1);
  assert.equal(worst({ limit: false, report: false }), 0);
  assert.equal(worst({ limit: true, report: false }), 0);
  assert.equal(play({ limit: false }).added, 30);
  assert.equal(play({ limit: true }).added, 30);
});

test('the safe migration sets the timeout first and tries again when refused', async () => {
  const add = await shown('addGiftNoteSafely');
  const db = client(2);
  let pauses = 0;
  assert.equal(await add(db, { tries: 5, pause: async () => { pauses += 1; } }), 3);
  assert.equal(pauses, 2);
  assert.match(db.sent[0], /SET lock_timeout/);
  assert.equal(db.sent.filter((sql) => sql.startsWith('ALTER')).length, 3);
});

test('the safe migration gives up after the last try, and passes other errors on at once', async () => {
  const add = await shown('addGiftNoteSafely');
  await assert.rejects(add(client(9), { tries: 3, pause: async () => {} }), { code: '55P03' });
  const other = client(9, '42701');
  await assert.rejects(add(other, { tries: 3, pause: async () => {} }), { code: '42701' });
  assert.equal(other.sent.filter((sql) => sql.startsWith('ALTER')).length, 1);
});
