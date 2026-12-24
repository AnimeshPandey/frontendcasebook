import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/filed-in-one-workspace-saved-in-another.js');
const ss = m.bookSessions();
const all = m.STRATEGIES.map((st) => m.totals(st, ss));
const cookie = all.slice(0, 3);

test("the book's table: renders 9,231 / 3,033 / 3,238 / 0 of 28,062, writes 384 / 384 / 384 / 0 of 3,926", () => {
  assert.deepEqual(all.map((t) => [t.leaks, t.views, t.wrongWrites, t.writes, m.pct(t.hits, t.views), t.entries]), [
    [9231, 28062, 384, 3926, '29.9%', 12625],
    [3033, 28062, 384, 3926, '17.8%', 3552],
    [3238, 28062, 384, 3926, '32.1%', 18213],
    [0, 28062, 0, 3926, '35.1%', 18213],
  ]);
});

test('every cookie version: 2,960 renders the server answered for the cookie, the rest from the cache', () => {
  assert.deepEqual(cookie.map((t) => [t.leaks - t.fromCache, t.fromCache]), [[2960, 6271], [2960, 73], [2960, 278]]);
});

test('all 384 wrong writes come from the 296 two-tab sessions; one tab has none', () => {
  for (const t of cookie) assert.deepEqual([t.twoTabSessions, t.twoTab.wrongWrites, t.wrongWrites - t.twoTab.wrongWrites], [296, 384, 0]);
  assert.deepEqual(cookie.map((t) => [t.twoTab.leaks, t.leaks - t.twoTab.leaks]), [[3918, 5313], [3033, 0], [3238, 0]]);
  assert.equal(m.SESSIONS - all[0].twoTabSessions, 704);
});

test("Cosima's seven steps: 3, 2, 3 and 0 of 4 renders wrong; 2, 2, 2 and 0 of 2 issues misplaced", () => {
  const r = m.STRATEGIES.map((st) => m.cosima(st));
  assert.deepEqual(r.map((x) => [x.leaks, x.views, x.wrongWrites, x.writes]), [[3, 4, 2, 2], [2, 4, 2, 2], [3, 4, 2, 2], [0, 4, 0, 2]]);
  assert.deepEqual([r[0].log[2].served, r[2].log[4].tenant, r[2].log[4].cached], ['lumen', 'harbour', 'lumen']);
});
