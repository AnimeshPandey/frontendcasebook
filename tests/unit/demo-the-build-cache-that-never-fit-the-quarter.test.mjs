import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { ITEMS, CAPACITY, CACHE, ASSUMPTIONS, fillFromTop, bestFit, weeklySaving, payback, gainPercent } = await import('../../src/assets/js/demos/the-build-cache-that-never-fit-the-quarter.js');
const names = (plan) => plan.chosen.map((i) => i.name);

test('20 points from the top: 4 items worth 129, both 10-point debt items skipped with 9 left', () => {
  const top = fillFromTop(ITEMS, CAPACITY);
  assert.deepEqual([top.points, top.value], [20, 129]);
  assert.deepEqual(names(top), ['checkout redesign', 'search autocomplete', 'error monitoring for the SPA', 'onboarding tour']);
  assert.deepEqual(top.turns.filter((t) => t.item.kind === 'debt' && t.item.points === 10).map((t) => [t.taken, t.left]), [[false, 9], [false, 9]]);
});

test('the best of 256 combinations is the cache and the flaky-test work, 149, 16% more', () => {
  const best = bestFit(ITEMS, CAPACITY);
  assert.deepEqual(names(best), ['remote build cache', 'flaky test quarantine and fixes']);
  assert.deepEqual([best.points, best.value, best.tried, gainPercent(129, best.value)], [20, 149, 256, 16]);
});

test('the two methods agree at 19 and 21 points, and differ at 16 and 20', () => {
  const both = (cap) => [fillFromTop(ITEMS, cap).value, bestFit(ITEMS, cap).value];
  assert.deepEqual([both(16), both(19), both(20), both(21)], [[108, 109], [121, 121], [129, 149], [163, 163]]);
});

test('the cache saves $15,000 a week and is $7,300 down in week 4, $6,500 up in week 5', () => {
  const p = payback(CACHE);
  assert.equal(weeklySaving(CACHE), 15000);
  assert.deepEqual([p.week, p.timeline[3], p.timeline[4], p.timeline[12]], [5, -7300, 6500, 116900]);
});

test('payback by assumption: weeks 5, 9, 3, 11, 9 and never', () => {
  assert.deepEqual(ASSUMPTIONS.map((a) => payback({ ...CACHE, ...a.change }).week), [5, 9, 3, 11, 9, null]);
  assert.equal(weeklySaving({ ...CACHE, minutesAfter: 23 }), 1000);
});
