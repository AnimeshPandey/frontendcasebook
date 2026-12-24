import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/select-all-ran-the-filter-again.js');
const runs = m.runAll();
const one = (x) => Math.round(x * 10) / 10;

test("the book's table: 11,909 missed, 50.8 stale after 72 s, 41.6 unseen, 0 for pinned ids", () => {
  const book = m.SELECT.map((p) => m.bulkEdit(m.selections(m.mulberry32(m.SEED), m.RUNS), p));
  assert.deepEqual(book.map((b) => [Math.round(b.missed), one(b.stale), one(b.unseen), b.wait]), [[11909, 0, 0, 0], [0, 50.8, 0, 72], [0, 0, 41.6, 0], [0, 0, 0, 0]]);
  const s = Object.fromEntries(m.SELECT.map((p) => [p.mode, m.summary(runs, p.mode)]));
  assert.deepEqual([Math.round(s.page.missed), one(s.ids.stale), one(s.filter.unseen), s.snapshot.unseen + s.snapshot.stale], [11909, 50.8, 41.6, 0]);
});

test('run 1: the filter version reports 11,999 with 43 unseen in and 44 seen out; ids move 50 stale ones', () => {
  const { filter, ids, snapshot } = runs[0];
  assert.deepEqual([filter.changed, filter.unseen, filter.silent, filter.unseen + filter.silent], [11999, 43, 44, 87]);
  assert.deepEqual([ids.changed, ids.stale, ids.wait], [12000, 50, 72]);
  assert.deepEqual([snapshot.changed, snapshot.skipped, snapshot.unseen, snapshot.stale], [11956, 44, 0, 0]);
});

test('over 100 runs the filter total stays within 24 of 12,000 while about 83 tickets per run differ', () => {
  const f = m.summary(runs, 'filter');
  assert.equal(f.maxOff, 24);
  const differ = runs.reduce((a, r) => a + r.filter.unseen + r.filter.silent, 0) / runs.length;
  assert.equal(Math.round(differ), 83);
  assert.equal(one(m.summary(runs, 'snapshot').skipped), 41.2);
  assert.ok(runs.every((r) => r.snapshot.changed + r.snapshot.skipped === m.MATCHING));
});
