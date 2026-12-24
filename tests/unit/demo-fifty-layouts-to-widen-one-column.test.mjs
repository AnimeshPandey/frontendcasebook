import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { drag, frameLayout, tracker, interleaved, batched, BUDGET_MS } = await import('../../src/assets/js/demos/fifty-layouts-to-widen-one-column.js');
const rows = () => Array.from({ length: 50 }, () => ({ style: {}, offsetHeight: 40 }));

test('one frame: 50 forced layouts read in turn, 49 reading first, 1 batched', () => {
  const run = (fn) => { const t = tracker(); fn(t); return [t.writes, t.reads, t.forced]; };
  assert.deepEqual(run((t) => interleaved(rows(), '60%', t)), [50, 50, 50]);
  assert.deepEqual(run((t) => interleaved(rows(), '60%', t, true)), [50, 50, 49]);
  assert.deepEqual(run((t) => batched(rows(), '60%', t)), [100, 50, 1]);
});

test('a 30-frame drag: 1,500 forced layouts, 1,470, 30, and 0 with an observer', () => {
  assert.equal(drag('interleaved').forced, 1500);
  assert.equal(drag('readFirst').forced, 1470);
  assert.equal(drag('batched').forced, 30);
  assert.equal(drag('observer').forced, 0);
});

test("the book's model: 500, 10, 2.5 and 10 ms of layout a frame on 5,000 elements", () => {
  assert.deepEqual(frameLayout(50, 'interleaved'), { forced: 50, nodes: 250000, ms: 500 });
  assert.deepEqual(frameLayout(50, 'batched'), { forced: 1, nodes: 5000, ms: 10 });
  assert.deepEqual(frameLayout(50, 'contained'), { forced: 50, nodes: 1250, ms: 2.5 });
  assert.deepEqual(frameLayout(50, 'observer'), { forced: 0, nodes: 5000, ms: 10 });
  assert.deepEqual(frameLayout(50, 'readFirst'), { forced: 49, nodes: 245000, ms: 490 });
  assert.equal(Math.round(frameLayout(50, 'interleaved').ms / BUDGET_MS), 30);
});

test('the batched frame places every row at the sum of the heights above it', () => {
  const r = rows();
  assert.equal(batched(r, '60%', tracker()), 2000);
  assert.equal(r[3].style.top, '120px');
});
