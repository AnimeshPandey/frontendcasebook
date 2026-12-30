import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/shelf-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/shelf-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/shelf-${name}.js`, 'utf8');
const all = ['resume', 'room', 'check', 'renew', 'whole'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['drop', 'full', 'weeks', 'flight', 'closed'];
const passing = (createFeed) => checks.map((c) => c.passes(createFeed));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['resume', 'drop', 'again'],
    ['room', 'full', 'stuck'],
    ['check', 'weeks', 'ghost'],
    ['renew', 'flight', 'locked'],
    ['whole', 'closed', 'half'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, []);
});

test('each thing happens once, and the boxes are locked after the first', () => {
  const state = run(['drop', 'resume:on', 'drop']);
  assert.equal(can(state).drop, false);
  assert.equal(state.resume, false);
  assert.equal(state.log.length, 2);
});

test('start again keeps the boxes and clears the rest', () => {
  const state = run(['room:on', 'drop', 'restart']);
  assert.equal(state.room, true);
  assert.deepEqual(state.wrong, []);
  assert.equal(can(state).drop, true);
});

test('the fixed shelf passes every check and the broken one does not', () => {
  assert.deepEqual(passing(load(code('fixed'))), checks.map(() => true));
  assert.ok(passing(load(code('broken'))).filter(Boolean).length <= 1);
});

test('a shelf that trusts its own memory of the bytes fails the eviction check', () => {
  const weak = code('fixed').replace('if (saved(id) < item.size)', 'if ((item.done = item.done || saved(id) >= item.size) === false)');
  assert.equal(checks[4].passes(load(weak)), false);
});

test('each predict card shows what the demo really does', () => {
  const { shelf } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(shelf.length, 6);
  for (const card of shelf) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
