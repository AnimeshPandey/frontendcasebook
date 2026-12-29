import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, afterStep, summary } from '../../src/assets/js/dsa/progress.js';

test('the first success is remembered, and a second one the same day adds nothing', () => {
  const once = afterStep(undefined, '2026-12-29');
  assert.deepEqual(once, { first: '2026-12-29' });
  assert.equal(afterStep(once, '2026-12-29'), once);
});

test('a success on a later day is marked, and only the first such day', () => {
  const later = afterStep({ first: '2026-12-29' }, '2027-01-01');
  assert.deepEqual(later, { first: '2026-12-29', later: '2027-01-01' });
  assert.equal(afterStep(later, '2027-02-01'), later);
});

test('a later day does not count when the answer was still on the screen', () => {
  const once = { first: '2026-12-29' };
  assert.equal(afterStep(once, '2026-12-30', false), once);
});

test('the summary lists the steps in lesson order', () => {
  const steps = { twist: { first: 'a' }, predict: { first: 'a', later: 'b' } };
  assert.deepEqual(summary({ steps }), { done: ['predict', 'variation'], later: ['predict'] });
  assert.deepEqual(summary(undefined), { done: [], later: [] });
  assert.equal(STEPS.length, 5);
});

test('review dates saved before this feature still count as writing', () => {
  assert.deepEqual(summary({ review: { times: 1, due: 'x' } }), { done: ['write'], later: [] });
  assert.deepEqual(summary({ review: { times: 2, due: 'x' } }), { done: ['write'], later: ['write'] });
  // The second problem moves the review dates too, so they no longer speak for the first.
  assert.deepEqual(summary({ steps: { again: { first: '2026-12-29' } }, review: { times: 2, due: 'x' } }), { done: [], later: [] });
});
