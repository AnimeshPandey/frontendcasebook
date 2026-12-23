import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { SONGS, createLiveReorder, createReorderController, playDrag, audit, isPermutation, letters } = await import('../../src/assets/js/demos/reorder-without-losing-a-row.js');
const run = (make, to, finish) => playDrag(make(SONGS), 'Drift', to, finish);
const last = (steps) => steps.at(-1).order;

test('dragging Drift to the end leaves three Drifts and loses Echo and Fade in the broken version', () => {
  const steps = run(createLiveReorder, 7);
  assert.equal(steps[1].order[3], 'Echo');
  assert.equal(letters(last(steps)), 'A B C D G D H D');
  assert.deepEqual(audit(SONGS, last(steps)), { rows: 8, distinct: 6, gone: ['Echo', 'Fade'], extra: [{ id: 'Drift', n: 3 }], ok: false });
});

test('the controller gives a permutation and leaves the list alone until the drop', () => {
  const steps = run(createReorderController, 7);
  assert.equal(letters(last(steps)), 'A B C E F G H D');
  assert.ok(isPermutation(SONGS, last(steps)));
  const c = createReorderController(SONGS);
  c.beginDrag('Drift'); c.hoverAt(4); c.hoverAt(5);
  assert.deepEqual(c.ids, SONGS);
});

test('Escape after two rows keeps the damage only in the broken version', () => {
  assert.equal(letters(last(run(createLiveReorder, 5, 'cancel'))), 'A B C D F D G H');
  assert.deepEqual(last(run(createReorderController, 5, 'cancel')), SONGS);
});

test('a one-row move gives the same order in both versions', () => {
  const a = last(run(createLiveReorder, 4));
  assert.deepEqual(a, last(run(createReorderController, 4)));
  assert.equal(letters(a), 'A B C E D F G H');
});

test('moving up through the broken handler duplicates too', () => {
  assert.equal(audit(SONGS, last(run(createLiveReorder, 0))).ok, false);
  assert.equal(letters(last(run(createReorderController, 0))), 'D A B C E F G H');
});
