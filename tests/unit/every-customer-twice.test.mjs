import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/every-customer-twice.js');

const page = readFileSync(new URL('../../src/cases/every-customer-twice/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((match) => match[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

// The bytes a spreadsheet writes: EF BB BF, then the header.
const BYTES = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('id,name,phone\r\n7,Ana,555-0107\r\n8,Bo,555-0108\r\n')]);

function customers() {
  const rows = new Map([['7', { id: '7' }], ['8', { id: '8' }]]);
  let extra = 0;
  return {
    rows,
    has: (id) => rows.has(id),
    update: (id, row) => rows.set(id, row),
    insert: (row) => rows.set(row.id ?? `new-${(extra += 1)}`, row),
  };
}

test('what the page says about Node: which readers keep the mark', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mark-'));
  writeFileSync(join(dir, 'c.csv'), BYTES);
  assert.equal(readFileSync(join(dir, 'c.csv'), 'utf8')[0], '\uFEFF');
  assert.equal(BYTES.toString('utf8')[0], '\uFEFF');
  assert.equal(new TextDecoder().decode(BYTES)[0], 'i');
  assert.equal(new TextDecoder('utf-8', { ignoreBOM: true }).decode(BYTES)[0], '\uFEFF');
  assert.equal((await new Blob([BYTES]).text())[0], 'i');
  assert.equal((await new Response(BYTES).text())[0], 'i');
  assert.equal('\uFEFFid'.trim(), 'id');
  assert.equal('\u200Bid'.trim().length, 3);
  rmSync(dir, { recursive: true, force: true });
});

test('the demo doubles the customers only when the header is trusted', () => {
  assert.deepEqual(play({ check: false }), { updated: 0, added: 3, total: 6, error: '', first: '\uFEFFid' });
  assert.equal(play({ check: false, bom: false }).total, 3);
  assert.equal(play({ check: true }).updated, 3);
  const renamed = play({ check: true, renamed: true });
  assert.equal(renamed.total, 3);
  assert.match(renamed.error, /customer_id/);
  assert.equal(play({ check: false, renamed: true }).total, 6);
});

test('the first code on the page adds every row of a marked file', async () => {
  const { importCustomers } = await load(blocks[0]);
  const db = customers();
  assert.deepEqual(importCustomers(db, BYTES.toString('utf8')), { updated: 0, added: 2 });
  assert.equal(db.rows.size, 4);
});

test('the second code on the page updates them, and refuses a file without the key', async () => {
  const { importCustomers } = await load(blocks[1]);
  const db = customers();
  assert.deepEqual(importCustomers(db, BYTES.toString('utf8')), { updated: 2, added: 0 });
  assert.throws(() => importCustomers(db, 'customer_id,name\n7,Ana\n'), /No id column. Found: customer_id, name/);
  assert.throws(() => importCustomers(db, 'id,name\n7,Ana\n,Bo\n'), /Nothing was imported/);
  assert.equal(db.rows.size, 2);
});

test('the second code on the page refuses empty files and blank ids, and reads old line endings', async () => {
  const { importCustomers } = await load(blocks[1]);
  const db = customers();
  assert.throws(() => importCustomers(db, ''), /No id column. Found: nothing/);
  assert.throws(() => importCustomers(db, 'id,name\n'), /no rows/);
  assert.throws(() => importCustomers(db, 'id,name\n  ,Bo\n'), /A row has no id/);
  assert.equal(db.rows.size, 2);
  assert.deepEqual(importCustomers(db, 'id,name\r7,Ana\r   \r8,Bo\r'), { updated: 2, added: 0 });
});
