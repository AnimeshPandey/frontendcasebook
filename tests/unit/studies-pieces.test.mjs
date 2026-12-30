import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/pieces-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/pieces-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/pieces-${name}.js`, 'utf8');
const all = ['shell', 'form', 'space', 'retry', 'code'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['slow', 'early', 'jump', 'broken', 'gone'];
const passing = (create) => Promise.all(checks.map((c) => c.passes(create)));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['shell', 'slow', 'blank'],
    ['form', 'early', 'dead'],
    ['space', 'jump', 'moved'],
    ['retry', 'broken', 'spin'],
    ['code', 'gone', 'soft'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, []);
});

test('each thing happens once, and the boxes are locked after the first', () => {
  const state = run(['slow', 'shell:on', 'slow']);
  assert.equal(can(state).slow, false);
  assert.equal(state.shell, false);
  assert.equal(state.log.length, 2);
});

test('start again keeps the boxes and clears the rest', () => {
  const state = run(['form:on', 'slow', 'restart']);
  assert.equal(state.form, true);
  assert.deepEqual(state.wrong, []);
  assert.equal(can(state).slow, true);
});

test('the fixed page passes every check and the broken one does not', async () => {
  assert.deepEqual(await passing(load(code('fixed'))), checks.map(() => true));
  assert.ok((await passing(load(code('broken')))).filter(Boolean).length <= 1);
});

test('a page that waits for both before sending fails the first check', async () => {
  const weak = code('fixed').replace('const item = await findItem(id);', 'const [item] = await Promise.all([findItem(id), findReviews(id).catch(() => null)]);');
  assert.equal(await checks[0].passes(load(weak)), false);
});

test('each predict card shows what the demo really does', () => {
  const { pieces } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(pieces.length, 6);
  for (const card of pieces) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
