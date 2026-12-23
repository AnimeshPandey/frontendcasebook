import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { DASHBOARD, ABOVE_FOLD, PLANS, mergeExact, plan, load, averages, mulberry32, sec } = await import('../../src/assets/js/demos/twenty-four-widgets-twenty-four-queries.js');

test('24 widgets, 8 at the top; merging gives 17 queries, and limits and extra filters never share', () => {
  assert.equal(DASHBOARD.length, 24);
  assert.equal(ABOVE_FOLD.length, 8);
  const qs = mergeExact(DASHBOARD);
  assert.equal(qs.length, 17);
  assert.equal(DASHBOARD.length - qs.length, 7);
  assert.deepEqual(qs.find((q) => q.widgets.includes('revenue')).widgets, ['revenue', 'orders']);
  assert.deepEqual(qs.find((q) => q.widgets.includes('sessions-by-day')).widgets, ['users-by-day', 'sessions-by-day']);
  for (const id of ['top-products', 'top-campaigns', 'emea-revenue-by-day']) assert.deepEqual(qs.find((q) => q.widgets.includes(id)).widgets, [id]);
});

test('averaged over 200 loads: 4.01 s, then 2.91 s merged, then 1.52 s with the top first', () => {
  const [one, merged, top] = PLANS.map((p) => averages(p));
  assert.deepEqual([one, merged, top].map((a) => a.requests), [24, 17, 17]);
  assert.deepEqual([one, merged, top].map((a) => sec(a.visibleMs)), ['4.01 s', '2.91 s', '1.52 s']);
  assert.deepEqual([one, merged, top].map((a) => sec(a.allMs)), ['4.64 s', '3.55 s', '3.45 s']);
  assert.deepEqual([one, merged, top].map((a) => sec(a.warehouseMs, 1)), ['14.6 s', '10.7 s', '10.7 s']);
});

test('Ad spend is query 23 of 24, then 7 of 17; the top of the page needs 7 queries', () => {
  assert.equal(load(mulberry32(102), DASHBOARD, PLANS[0]).position.spend, 23);
  const r = load(mulberry32(102), DASHBOARD, PLANS[2]);
  assert.equal(r.position.spend, 7);
  assert.equal(new Set(ABOVE_FOLD.map((id) => r.position[id])).size, 7);
  assert.ok(plan(DASHBOARD, PLANS[2]).slice(0, 7).every((q) => q.widgets.some((id) => ABOVE_FOLD.includes(id))));
});
