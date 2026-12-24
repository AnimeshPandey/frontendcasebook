import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/left-in-march-still-reading-the-channel.js');

const chs = m.channels();
const pick = (r) => [r.removeOneOfBig, r.encryptions, r.leaverReads, r.stolenReads];

test('the book seed gives 1,000 channels, 169,444 removals and 98 thefts', () => {
  const r = m.runYear(chs, 'never');
  assert.deepEqual([r.channels, r.removed, r.thefts], [1000, 169444, 98]);
});

test('broken: one key lets each leaver read 44,917 messages and stolen keys 9,842', () => {
  assert.deepEqual(pick(m.runYear(chs, 'never')), [0, 0, 44917, 9842]);
});

test('fixed: the book table for re-encrypting, the tree and weekly updates', () => {
  assert.deepEqual(pick(m.runYear(chs, 'pairwise')), [4999, 416640, 0, 9842]);
  assert.deepEqual(pick(m.runYear(chs, 'tree')), [13, 1921, 0, 9842]);
  assert.deepEqual(pick(m.runYear(chs, 'updates', 7)), [13, 401322, 0, 223]);
});

test('update interval: every day 32 messages for 2,805,405 encryptions, every 30 days 942 for 94,090', () => {
  assert.deepEqual(pick(m.runYear(chs, 'updates', 1)), [13, 2805405, 0, 32]);
  assert.deepEqual(pick(m.runYear(chs, 'updates', 30)), [13, 94090, 0, 942]);
});

test('per removal: n - 1 pairwise, one per tree level', () => {
  assert.deepEqual([m.perRemoval(8, 'pairwise'), m.perRemoval(8, 'tree'), m.perRemoval(5000, 'tree')], [7, 3, 13]);
});
