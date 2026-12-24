import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/every-click-sent-two-totals.js');

function bookDiamond(make) {
  const g = make();
  const a = g.signal(1);
  const b = g.computed(() => a.get() * 2);
  const c = g.computed(() => a.get() + 1);
  const d = g.computed(() => b.get() + c.get());
  const seen = [];
  g.effect(() => void seen.push(d.get()));
  g.resetStats();
  a.set(2);
  return { ...g.stats(), seen };
}

test("the book's diamond: eager 4 recomputes, 2 runs, sees 6; pull 3, 1, ends on 7", () => {
  assert.deepEqual(bookDiamond(m.createEagerGraph), { recomputes: 4, effectRuns: 2, seen: [4, 6, 7] });
  assert.deepEqual(bookDiamond(m.createPullGraph), { recomputes: 3, effectRuns: 1, seen: [4, 7] });
});

test('2 to 3 tickets: eager sends €97 then €99, pull sends €99 once', () => {
  assert.deepEqual([m.priceOf(2), m.priceOf(3)], [67, 99]);
  const e = m.change(m.basket(m.createEagerGraph), 1);
  assert.deepEqual([e.recomputes, e.effectRuns, e.glitches, e.sent.map((x) => x.total)], [4, 2, 1, [97, 99]]);
  const p = m.change(m.basket(m.createPullGraph), 1);
  assert.deepEqual([p.recomputes, p.effectRuns, p.glitches, p.sent.map((x) => x.total)], [3, 1, 0, [99]]);
});

test('every change, up or down, glitches once in eager and never in pull; the limits run nothing', () => {
  for (const [make, glitches] of [[m.createEagerGraph, 1], [m.createPullGraph, 0]]) {
    const b = m.basket(make);
    for (const d of [1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1]) assert.equal(m.change(b, d).glitches, glitches);
    assert.deepEqual(m.change(b, -1), { from: 1, to: 1, recomputes: 0, effectRuns: 0, sent: [], glitches: 0 });
    assert.deepEqual(m.tally(b), { changes: 13, events: 13 * (glitches + 1), glitches: 13 * glitches });
  }
});
