import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-reminder-that-came-three-times.js');

const page = readFileSync(new URL('../../src/cases/the-reminder-that-came-three-times/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

const orders = [{ id: 1, email: 'rua@example.com' }, { id: 2, email: 'tomas@example.com' }];

// A table with a primary key: an insert of a key that is there does nothing and says so.
function claims() {
  const keys = new Set();
  return {
    insert: async (id, day) => {
      const key = `${id}:${day}`;
      return keys.has(key) ? false : (keys.add(key), true);
    },
  };
}

test('the demo sends one reminder per copy without a claim', () => {
  assert.deepEqual(play({ claim: false }).sent, { Rua: 3, Tomas: 3 });
  assert.deepEqual(play({ claim: false, scaled: false }).sent, { Rua: 1, Tomas: 1 });
  assert.deepEqual(play({ claim: true }).sent, { Rua: 1, Tomas: 1 });
});

test('the code on the page: three copies running together', async () => {
  const remindAll = await shown('remindAll');
  const remindOnce = await shown('remindOnce');
  const count = async (job) => {
    const mail = [];
    const send = async (to) => mail.push(to);
    await Promise.all([1, 2, 3].map(() => job(send)));
    return mail.length;
  };
  assert.equal(await count((send) => remindAll(orders, send)), 6);
  const table = claims();
  assert.equal(await count((send) => remindOnce(table, orders, send, '2026-12-28')), 2);
  assert.equal(await count((send) => remindOnce(table, orders, send, '2026-12-29')), 2);
});
