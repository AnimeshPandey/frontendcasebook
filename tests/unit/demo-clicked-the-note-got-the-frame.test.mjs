import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { buildBoard, pickInDrawOrder, pickFromTop, contains, inBox, invert, multiply, tryProbes, mismatch } = await import('../../src/assets/js/demos/clicked-the-note-got-the-frame.js');

const board = buildBoard();
const name = (s) => (s ? s.name : 'nothing');

test('the inverse undoes the transform, so a tilted note is tested exactly', () => {
  const ideas = board.find((s) => s.name === 'Ideas');
  multiply(ideas.world, invert(ideas.world)).forEach((v, i) => assert.ok(Math.abs(v - [1, 0, 0, 1, 0, 0][i]) < 1e-9));
  assert.equal(inBox(ideas, 226, 50), true);
  assert.equal(contains(ideas, 226, 50), false);
});

test('drawing order and upright boxes pick the frame for a click on a note', () => {
  assert.equal(name(pickInDrawOrder(board, 85, 76)), 'Sprint 12');
  assert.equal(name(pickFromTop(board, 85, 76)), 'Fix login');
  assert.equal(name(pickInDrawOrder(board, 232, 117)), 'Ideas');
  assert.equal(name(pickFromTop(board, 232, 117)), 'Bugs');
  assert.equal(name(pickFromTop(board, 226, 50)), 'nothing');
});

test('4 of 6 test clicks go wrong in drawing order, none from the top', () => {
  assert.equal(tryProbes(board, pickInDrawOrder).filter((r) => !r.right).length, 4);
  assert.equal(tryProbes(board, pickFromTop).filter((r) => !r.right).length, 0);
});

test('drawing order disagrees with the canvas at 11,265 of 55,040 points, 20%', () => {
  const m = mismatch(board, pickInDrawOrder);
  assert.deepEqual([m.points, m.wrong, m.pct, m.onShape, m.wrongOnShape], [55040, 11265, 20, 34631, 8235]);
  assert.equal(mismatch(board, pickFromTop).wrong, 0);
});
