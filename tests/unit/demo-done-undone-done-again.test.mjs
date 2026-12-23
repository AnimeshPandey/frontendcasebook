import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { mulberry32, playStory, simulate, sync } = await import('../../src/assets/js/demos/done-undone-done-again.js');

const counts = (r) => [r.renders, r.outOfStep, r.vanished, r.overwrites, r.pointsLost];

test('2,000 ticks at seed 991 reproduce the book chapter: 311 vanished renders when replacing, 0 when rebasing', () => {
  assert.deepEqual(counts(sync(mulberry32(991), 'values', 2000)), [2006, 235, 5, 18, 21]);
  assert.deepEqual(counts(sync(mulberry32(991), 'replace', 2000)), [2006, 313, 311, 0, 0]);
  assert.deepEqual(counts(sync(mulberry32(991), 'rebase', 2000)), [2006, 0, 0, 0, 0]);
  for (let seed = 0; seed < 15; seed++) assert.deepEqual(counts(sync(mulberry32(seed), 'rebase', 300)).slice(1), [0, 0, 0, 0]);
});

test("Linnea's Done: gone at ticks 2 to 4 when replacing, on screen in all 9 renders when rebasing", () => {
  const replace = playStory('replace');
  const rebase = playStory('rebase');
  assert.deepEqual([replace.renders, replace.goneAt, replace.outOfStep], [9, [2, 3, 4], 3]);
  assert.deepEqual([rebase.goneAt, rebase.done, rebase.outOfStep, rebase.frames[2].shown.labels], [[], 9, 0, 1]);
});

test("skipping updates on rows with pending edits keeps Done but hides Emeka's label at ticks 2 to 4", () => {
  const skip = playStory('values');
  assert.deepEqual([skip.goneAt, skip.done], [[], 9]);
  assert.deepEqual(skip.frames.map((f) => f.shown.labels), [0, 0, 0, 0, 0, 1, 1, 1, 1]);
});

test('estimate 3, your +1 pending, +2 arrives: skipping shows 4, rebasing shows 6', () => {
  const ticks = [{ mine: { row: 0, kind: 'bump', arg: 1 } }, { theirs: { row: 0, kind: 'bump', arg: 2 } }];
  const start = [{ status: 0, labels: 0, est: 3 }];
  assert.equal(simulate(ticks, 'values', start).frames[1].shown.est, 4);
  const rebase = simulate(ticks, 'rebase', start);
  assert.deepEqual([rebase.frames[1].shown.est, rebase.frames.at(-1).shown.est], [6, 6]);
});
