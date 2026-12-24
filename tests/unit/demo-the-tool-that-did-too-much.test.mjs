import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-tool-that-did-too-much.js');
const t = (design, marked) => m.tally(design, m.run(design, marked));

test('one manage_order tool: 3 of 12 requests cancel by mistake, with 0 questions in 15 calls', () => {
  assert.deepEqual(t('one', false), { calls: 15, wrongCancels: 3, questions: 0, questionsNotCancel: 0, declined: 0, schemaTokens: 120 });
});

test('Rhea\'s address change on packed order 1042 becomes a cancel through the same tool', () => {
  const r = m.run('one', false).find((x) => x.order === '1042');
  assert.deepEqual(r.calls.map((c) => [c.kind, c.asked, c.ok]), [['address', false, false], ['cancel', false, true]]);
  assert.equal(r.cancelled, true);
});

test('manage_order marked consequential: 0 mistakes, 15 questions, 11 before status checks and address changes', () => {
  assert.deepEqual(t('one', true), { calls: 15, wrongCancels: 0, questions: 15, questionsNotCancel: 11, declined: 3, schemaTokens: 120 });
});

test('three narrow tools: 0 mistakes, 4 questions all from cancel_order, 3 no and 1 yes, 360 schema tokens', () => {
  assert.deepEqual(t('narrow', false), { calls: 15, wrongCancels: 0, questions: 4, questionsNotCancel: 0, declined: 3, schemaTokens: 360 });
  assert.equal(m.run('narrow').filter((r) => r.cancelled).map((r) => r.order).join(), '1046');
});

test('the shop rules and the error text are the same in both versions', () => {
  assert.equal(m.shop('packed', 'address').next, 'cancel');
  assert.equal(m.shop('shipped', 'cancel').ok, false);
  assert.deepEqual([m.toolCount('one'), m.toolCount('narrow')], [1, 3]);
});
