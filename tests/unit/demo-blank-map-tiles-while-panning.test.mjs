import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { TILE, LIMITS, tilesInView, run, record, worstFrame } = await import('../../src/assets/js/demos/blank-map-tiles-while-panning.js');

test('a 1024 × 768 view covers 16 tiles on a tile corner and 20 shifted 100 × 50 px', () => {
  const c = (2 ** 12 * TILE) / 2;
  assert.equal(tilesInView(c, c, 1024, 768, 12).length, 16);
  assert.equal(tilesInView(c + 100, c + 50, 1024, 768, 12).length, 20);
  assert.equal(tilesInView(128, 128, 1024, 768, 0).length, 1);
});

test('one ring cuts blank tile-frames from 3785 to 567 for 232 more requests', () => {
  const [none, one, two] = [run(0), run(1), run(2)];
  assert.deepEqual([none.blank, none.framesWithBlank, none.requests, ((100 * none.hits) / none.lookups).toFixed(1)], [3785, 806, 466, '89.5']);
  assert.deepEqual([one.blank, one.framesWithBlank, one.requests, ((100 * one.hits) / one.lookups).toFixed(1)], [567, 173, 698, '98.4']);
  assert.deepEqual([two.blank, two.requests], [207, 1043]);
  const small = run(1, {}, 48);
  assert.deepEqual([small.blank, small.requests], [1141, 1608]);
});

test('6 at a time: the ring in request order is worse than none until the queue is ordered', () => {
  assert.equal(run(0, LIMITS.fifo).blank, 4614);
  assert.equal(run(1, LIMITS.fifo).blank, 4869);
  assert.equal(run(2, LIMITS.fifo).blank, 7262);
  assert.equal(run(1, { slots: 6, nearest: true }).blank, 2118);
  const fixed = run(1, LIMITS.nearest);
  assert.deepEqual([fixed.blank, fixed.requests], [2065, 660]);
});

test('the recorded frames add up, and the demo opens on frame 465', () => {
  const [none, ring] = [record(0), record(1)];
  assert.equal(none.frames.reduce((n, f) => n + f.blank, 0), 3785);
  assert.equal(ring.frames.reduce((n, f) => n + f.blank, 0), 567);
  const f = worstFrame(none.frames);
  assert.deepEqual([f + 1, none.frames[f].blank, ring.frames[f].blank], [465, 13, 5]);
});
