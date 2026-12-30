import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/ferry-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/ferry-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/ferry-${name}.js`, 'utf8');
const all = ['resume', 'trust', 'save', 'renew', 'match'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['drop', 'short', 'reload', 'week', 'edit'];
const passing = (create) => Promise.all(checks.map((c) => c.passes(create)));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['resume', 'drop', 'again'],
    ['trust', 'short', 'short'],
    ['save', 'reload', 'lost'],
    ['renew', 'week', 'retry'],
    ['match', 'edit', 'mixed'],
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
  const state = run(['save:on', 'drop', 'restart']);
  assert.equal(state.save, true);
  assert.deepEqual(state.wrong, []);
  assert.equal(can(state).drop, true);
});

test('the fixed upload passes every check and the broken one does not', async () => {
  assert.deepEqual(await passing(load(code('fixed'))), checks.map(() => true));
  assert.ok((await passing(load(code('broken')))).filter(Boolean).length <= 1);
});

test('an upload keyed on the name alone fails the changed file check', async () => {
  const weak = code('fixed').replace('[file.name, file.size, file.lastModified]', '[file.name]');
  assert.equal(await checks[4].passes(load(weak)), false);
});

test('each predict card shows what the demo really does', () => {
  const { ferry } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(ferry.length, 6);
  for (const card of ferry) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
