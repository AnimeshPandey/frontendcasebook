import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-email-that-went-out-twice.js');

test('broken: of 7 reload moments, 3 send a second email, 1 sends none, 3 send one', () => {
  assert.deepEqual(m.everyMoment(false), { total: 7, twice: 3, none: 1, once: 3, staleCards: 3 });
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((s) => m.play(s, false).emails), [0, 1, 1, 2, 2, 2, 1]);
});

test('fixed: exactly one email at every moment, and no answered question shown again', () => {
  assert.deepEqual(m.everyMoment(true), { total: 7, twice: 0, none: 0, once: 7, staleCards: 0 });
});

test('a lost answer is asked again in both versions, and sends once', () => {
  for (const fixed of [false, true]) assert.deepEqual([m.play(2, fixed).approvals, m.play(2, fixed).emails], [2, 1]);
});

test('the default moment: broken sends from r2 and r3, fixed from r2 only', () => {
  assert.deepEqual(m.play(4, false).server.sent, ['r2', 'r3']);
  assert.deepEqual(m.play(4, true).server.sent, ['r2']);
});

test('the same answer again: no key sends a third email, the key t-7:i1 sends none', () => {
  const b = m.play(4, false);
  assert.equal(m.sendAgain(b).runId, 'r4');
  assert.equal(b.emails, 3);
  const f = m.play(4, true);
  assert.deepEqual(m.sendAgain(f), { runId: 'r3', sent: false, first: 'r2' });
  assert.equal(f.emails, 1);
  assert.equal(m.KEY, 't-7:i1');
});
