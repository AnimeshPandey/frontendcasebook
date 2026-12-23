import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { FINDERS, realThreats, survey, find, findChance, loss, NAMES } = await import('../../src/assets/js/demos/the-invite-link-the-checklist-missed.js');
const { ts, draws } = realThreats();
const [checklist, diagram, abuse] = FINDERS.map((f) => survey(ts, draws, f));
const byKind = (r) => r.kinds.map((k) => [k.kind, k.found, k.n, k.missedLoss]);

test('the Top 10 checklist finds 19 of 40, none of the 6 logic flaws, and misses $124k of $262k', () => {
  assert.deepEqual([checklist.found, checklist.missedLoss, checklist.total], [19, 124, 262]);
  assert.deepEqual(byKind(checklist), [['injection', 6, 9, 10], ['session', 4, 9, 8], ['logic', 0, 6, 80], ['supply chain', 3, 4, 6], ['data exposure', 6, 12, 20]]);
});

test('the data-flow diagram finds 27 and misses $94k; abuse cases take it to 29 and $36k', () => {
  assert.deepEqual([diagram.found, diagram.missedLoss, diagram.logic.found], [27, 94, 1]);
  assert.deepEqual([abuse.found, abuse.missedLoss, abuse.logic.found], [29, 36, 3]);
  assert.deepEqual(byKind(abuse).map((k) => k[1]), [4, 7, 3, 4, 11]);
});

test('the invite link is the largest threat: 10% a year of $473k, missed until abuse cases', () => {
  const top = [...ts].sort((a, b) => loss(b) - loss(a))[0];
  assert.deepEqual([top.id, top.kind, top.likelihood, top.impact, Math.round(loss(top))], ['T36', 'logic', 0.1, 473, 47]);
  assert.ok(NAMES.T36.includes('invite') && NAMES.T38.includes('coupon'));
  assert.deepEqual([checklist, diagram, abuse].map((r) => r.missed.slice(0, 2).map((t) => t.id)), [['T36', 'T38'], ['T36', 'T38'], ['T01', 'T13']]);
});

test('logic flaws get 10%, 30% and 75% chances; find() matches the survey', () => {
  const logic = ts.find((t) => t.kind === 'logic');
  assert.deepEqual(FINDERS.map((f) => findChance(logic, f)), [0.1, 0.3, 0.75]);
  assert.deepEqual(FINDERS.map((f) => find(ts, draws, f)), [{ found: 19, missedLoss: 124 }, { found: 27, missedLoss: 94 }, { found: 29, missedLoss: 36 }]);
});
