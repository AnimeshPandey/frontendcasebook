import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-invoice-one-number-down.js');

const page = readFileSync(new URL('../../src/cases/the-invoice-one-number-down/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code.replaceAll('&amp;', '&'))}`))[name];
};

// A table of two invoices that honours the owner condition when the query has it.
const db = {
  async query(sql, [id, accountId]) {
    const rows = [{ id: '1041', account: 'other', total: 90 }, { id: '1042', account: 'sam', total: 40 }];
    return { rows: rows.filter((r) => r.id === id && (!sql.includes('account_id = $2') || r.account === accountId)) };
  },
};
const sam = { accountId: 'sam' };

test('the handler on the page hands over another account\'s invoice', async () => {
  const get = await shown('getInvoiceBroken');
  assert.equal((await get(db, sam, '1041')).status, 200);
});

test('the fixed handler shows only your own', async () => {
  const get = await shown('getInvoice');
  assert.deepEqual(await get(db, sam, '1041'), { status: 404 });
  assert.equal((await get(db, sam, '1042')).status, 200);
});

test('the demo matches: random ids stop guessing and not a forwarded link', () => {
  assert.equal(play({ scoped: false }).leaked, true);
  assert.equal(play({ scoped: false, random: true }).leaked, false);
  assert.equal(play({ scoped: false, random: true, forwarded: true }).leaked, true);
  assert.equal(play({ scoped: true }).leaked, false);
  assert.equal(play({ scoped: true, random: true, forwarded: true }).leaked, false);
});
