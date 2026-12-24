import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/asked-again-after-a-week-away.js');
const row = (kind, rs) => ((y) => [y.cappedBanners, y.otherBanners, y.stale])(m.year(kind, rs));

test("the book's model: 1,000 returning visitors, 55,359 visits, 304 in the capped browser", () => {
  const y = m.year('server');
  assert.deepEqual([y.visitors, y.visits, y.capped], [1000, 55359, 304]);
});

test('banners a year (capped, other) and visits on an answer over 6 months old', () => {
  assert.deepEqual(row('local'), [14.5, 1, 11015]);
  assert.deepEqual(row('script'), [14.5, 2.2, 0]);
  assert.deepEqual(row('server'), [2.2, 2.2, 0]);
  assert.equal(m.year('local').staleCapped, 0);
});

test("matches the book's own unit-test fixture for remember()", () => {
  const back = [
    { capped: true, granted: true, days: [0, 5, 13, 200] },
    { capped: false, granted: true, days: [0, 100, 190, 200] },
    { capped: false, granted: false, days: [0, 190] },
  ];
  assert.deepEqual(['local', 'script', 'server'].map((k) => row(k, back)), [[3, 1, 2], [3, 2, 0], [2, 2, 0]]);
});

test('the first capped visitor: back every 10 days, banner on 16 of 34 visits, 2 with the server', () => {
  const v = m.returners().find((r) => r.capped);
  assert.deepEqual([v.mean, v.days.length], [10, 34]);
  assert.deepEqual(['local', 'server'].map((k) => m.remember(v, k).banners.length), [16, 2]);
});

test('a capped visitor back after eight days is asked again unless the server set the cookie', () => {
  const v = { capped: true, granted: true, days: [0, 8] };
  assert.deepEqual(['local', 'script', 'server'].map((k) => m.remember(v, k).banners.length), [2, 2, 1]);
});
