import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-seat-that-sold-twice.js');

const page = readFileSync(new URL('../../src/cases/the-seat-that-sold-twice/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

// A table that answers after a tick, so two requests can overlap, with a unique key on the seat.
const table = () => {
  const rows = [];
  return {
    rows,
    async query(sql, [seat, personId]) {
      await null;
      const same = rows.filter((r) => r.seat === seat);
      if (sql.trim().startsWith('SELECT')) return { rowCount: same.length };
      if (sql.includes('ON CONFLICT') && same.length) return { rowCount: 0 };
      rows.push({ seat, personId });
      return { rowCount: 1 };
    },
  };
};

test('the handler on the page books one seat twice when two requests overlap', async () => {
  const book = await shown('bookSeatBroken');
  const db = table();
  assert.deepEqual(await Promise.all([book(db, 'A12', 1), book(db, 'A12', 2)]), ['booked', 'booked']);
  assert.equal(db.rows.length, 2);
});

test('the fixed handler on the page lets one request win', async () => {
  const book = await shown('bookSeat');
  const db = table();
  assert.deepEqual(await Promise.all([book(db, 'A12', 1), book(db, 'A12', 2)]), ['booked', 'taken']);
  assert.equal(db.rows.length, 1);
});

test('the demo matches: twice with a check, FOR UPDATE changes nothing, once when apart or constrained', () => {
  assert.equal(play({ constraint: false }).stored.length, 2);
  assert.equal(play({ constraint: false, forUpdate: true }).stored.length, 2);
  assert.equal(play({ constraint: false, apart: true }).stored.length, 1);
  assert.equal(play({ constraint: true }).stored.length, 1);
  assert.ok(play({ constraint: true }).steps.some(([who, what]) => who === 'Sam' && what.includes('waits')));
  assert.ok(!play({ constraint: true, apart: true }).steps.some(([, what]) => what.includes('waits')));
});
