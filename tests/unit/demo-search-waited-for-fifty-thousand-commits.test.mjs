import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/search-waited-for-fifty-thousand-commits.js');
const r = (x) => Math.round(x * 100) / 100;
const row = (batch) => {
  const w = m.writeRows(50000, batch);
  return [w.transactions, r(w.ms), r(w.readWaitMs), w.redo];
};

test("the book's model: one row per transaction takes 76.0 s, 75.0 s of it commits", () => {
  assert.deepEqual(row(1), [50000, 76000, 1.52, 1]);
  const s = m.split(50000, 1);
  assert.deepEqual([r(s.commitMs), r(s.rowMs)], [75000, 1000]);
  assert.deepEqual([m.sec(76000), m.sec(75000), m.sec(1000), m.msText(1.52)], ['76.0 s', '75.0 s', '1.00 s', '1.5 ms']);
});

test('batches of 500: 100 transactions, 1.15 s, reads wait at most 11.5 ms, 500 rows redone', () => {
  assert.deepEqual(row(500), [100, 1150, 11.5, 500]);
  assert.equal(r(m.split(50000, 500).commitMs), 150);
  assert.deepEqual([m.sec(1150), m.sec(150), m.msText(11.5)], ['1.15 s', '0.15 s', '11.5 ms']);
});

test('the other batch sizes in the comparison match the chapter table', () => {
  assert.deepEqual(row(50), [1000, 2500, 2.5, 50]);
  assert.deepEqual(row(5000), [10, 1015, 101.5, 5000]);
  assert.deepEqual(row(50000), [1, 1001.5, 1001.5, 50000]);
  assert.deepEqual([m.sec(1001.5), m.msText(1001.5)], ['1.00 s', '1,001.5 ms']);
});

test('the replay counts only committed transactions and ends with every row', () => {
  assert.equal(m.rowsWrittenBy(38000, 50000, 1), 25000);
  assert.equal(m.rowsWrittenBy(11, 50000, 500), 0);
  assert.equal(m.rowsWrittenBy(11.5, 50000, 500), 500);
  for (const b of m.BATCHES) assert.equal(m.rowsWrittenBy(m.writeRows(50000, b).ms, 50000, b), 50000);
  assert.equal(m.rowsWrittenBy(23, 1200, 500), 1000);
  assert.equal(m.rowsWrittenBy(m.writeRows(1200, 500).ms, 1200, 500), 1200);
});
