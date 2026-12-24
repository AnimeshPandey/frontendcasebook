import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/sorted-before-the-last-row.js');

test('Yvonne at 3 s: €219 two-stop flight with 5 of 12 in; the €189 direct lands at 7.1 s', () => {
  const p = m.decide('broken', 3000);
  assert.deepEqual([p.count, p.read.fare, p.booked.flight, p.over, p.moved], [5, 219, '06:30, 2 stops', 30, false]);
  const k = m.ROWS[10];
  assert.deepEqual([k.at, k.fare, k.flight], [7100, 189, '08:10, direct']);
});

test('at 2.5 s she reads €231 and the live sort puts the €219 row under her click', () => {
  const p = m.decide('broken', 2500);
  assert.deepEqual([p.count, p.read.fare, p.booked.fare, p.moved], [4, 231, 219, true]);
  assert.deepEqual([m.decide('fixed', 2500).moved, m.decide('fixed', 2500).booked.fare], [false, 189]);
  assert.deepEqual([m.decide('broken', 7000).moved, m.decide('broken', 7000).over], [true, 0]);
});

test('15 moments: broken 12 dearer (up to €59) and 3 moved; fixed 0 and 0, waits up to 7 s, 3.5 s mean', () => {
  assert.deepEqual(m.tally(m.replay('broken')), { moments: 15, dearer: 12, maxOver: 59, moved: 3, maxWait: 0, meanWait: 0 });
  assert.deepEqual(m.tally(m.replay('fixed')), { moments: 15, dearer: 0, maxOver: 0, moved: 0, maxWait: 7000, meanWait: 3500 });
});

test('the fixed table never moves a row already on screen after the sort', () => {
  for (const at of m.MOMENTS) for (let now = at; now < 8500; now += 100) {
    const a = m.view('fixed', at, now).entries.map((e) => e.row.id);
    assert.deepEqual(m.view('fixed', at, now + 100).entries.map((e) => e.row.id).slice(0, a.length), a);
  }
  assert.equal(m.view('fixed', 3000, 7900).label, 'Lowest so far');
  assert.equal(m.view('fixed', 3000, 8000).label, 'Cheapest');
});
