import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { STEPS, COL_W, ROW_H, build, tally, tidyUp, rowsTall, crossings, placeNew, layered, bookModel } = await import('../../src/assets/js/demos/add-one-step-lose-your-place.js');

test('auto-layout after every step: others move in 9 of 11 additions, 25 moves, the step before moves 9 times', () => {
  assert.equal(STEPS.length, 12);
  const s = build('broken');
  assert.deepEqual(tally(s.log), { additions: 11, editsThatMoved: 9, moves: 25, previousMoved: 9 });
  assert.deepEqual(s.log[6], [2, 3, 5, 6]);
  assert.deepEqual([rowsTall(s.pos), crossings(s.pos)], [4, 0]);
});

test('placing new steps moves nothing, ends 7 rows and 2 crossings; Tidy up moves 11 of 12 once', () => {
  const s = build('fixed');
  assert.equal(tally(s.log).moves, 0);
  assert.deepEqual([rowsTall(s.pos), crossings(s.pos)], [7, 2]);
  const t = tidyUp(s);
  assert.equal(t.moved.length, 11);
  assert.deepEqual([rowsTall(t.pos), crossings(t.pos)], [4, 0]);
  assert.deepEqual(t.pos, layered(STEPS.map((x) => x.after)));
});

test('a new step goes one column right of its further parent, in the first free row', () => {
  const pos = [{ x: 0, y: 0 }, { x: COL_W, y: 0 }, { x: 2 * COL_W, y: 0 }];
  assert.deepEqual(placeNew(pos, [1, 0]), { x: 2 * COL_W, y: ROW_H });
});

test("the book's 50 builders of 80 nodes: 62.0 of 80, 771 px and 56.2; 1,868 px and 62.3; tidy moves 79.0", () => {
  const b = bookModel();
  assert.deepEqual([b.every.editsThatMoved.toFixed(1), b.every.movedPerEdit.toFixed(1), b.every.crossings.toFixed(1), Math.round(b.every.height)], ['62.0', '2.7', '56.2', 771]);
  assert.deepEqual([b.place.editsThatMoved, Math.round(b.place.height), b.place.crossings.toFixed(1)], [0, 1868, '62.3']);
  assert.deepEqual([b.tidy.tidyMove.toFixed(1), Math.round(b.tidy.height), b.tidy.crossings.toFixed(1)], ['79.0', 771, '56.2']);
});
