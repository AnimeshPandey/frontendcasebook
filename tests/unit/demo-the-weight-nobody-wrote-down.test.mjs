import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { MATRIX, JANUARY, totals, winner, restsOn, setWeight, replay } = await import('../../src/assets/js/demos/the-weight-nobody-wrote-down.js');

test('January: islands 3.80, SSR 3.70, SPA 3.65, server components 3.50', () => {
  assert.deepEqual(totals(MATRIX, JANUARY).map((t) => t.toFixed(2)), ['3.65', '3.70', '3.80', '3.50']);
  assert.equal(winner(MATRIX, JANUARY), 'static pages + islands');
});

test('the decision rests on team familiarity: +0.036 hands it to the SPA, at 0.286', () => {
  const r = restsOn(MATRIX, JANUARY);
  assert.deepEqual([r.criterion, r.flip.delta.toFixed(3), (r.weight + r.flip.delta).toFixed(3), r.flip.to], ['team familiarity', '0.036', '0.286', 'client-side SPA']);
  assert.equal(winner(MATRIX, setWeight(JANUARY, 1, 0.28)), 'static pages + islands');
  assert.equal(winner(MATRIX, setWeight(JANUARY, 1, 0.29)), 'client-side SPA');
});

test('re-running the slide each time: 4 switches, 104 weeks, 5 wrong months, ends on SSR 3.89', () => {
  const r = replay('rerun');
  assert.deepEqual([r.switches, r.weeks, r.wrongMonths, r.edits], [4, 104, 5, 4]);
  assert.equal(r.steps[3].after, 'SSR with hydration');
  assert.equal(Math.max(...r.steps[3].totals).toFixed(2), '3.89');
});

test('keeping January\'s answer: 0 switches, but Aug to Dec on islands while the facts pick the SPA', () => {
  const r = replay('keep');
  assert.deepEqual([r.switches, r.wrongMonths], [0, 5]);
  assert.deepEqual(r.truth.slice(7), Array(5).fill('client-side SPA'));
});

test('the ADR: 1 switch in August, 0 wrong months, 3 dissents, ADR-0012 rests on SEO', () => {
  const r = replay('adr');
  assert.deepEqual([r.switches, r.weeks, r.wrongMonths, r.dissents], [1, 26, 0, 3]);
  assert.deepEqual(r.steps[2].totals.map((t) => t.toFixed(2)), ['3.83', '3.74', '3.56', '3.30']);
  assert.deepEqual(r.records.map((x) => [x.id, x.supersededBy]), [[7, 12], [12, null]]);
  const next = restsOn(MATRIX, r.records[1].weights);
  assert.deepEqual([next.criterion, next.flip.delta.toFixed(3), next.flip.to], ['SEO', '0.025', 'SSR with hydration']);
});
