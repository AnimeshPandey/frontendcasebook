import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/passkey-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/passkey-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/passkey-${name}.js`, 'utf8');
const all = ['other', 'calm', 'abort', 'tell', 'fresh'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['newphone', 'close', 'tap', 'removed', 'stale'];
const passing = (create) => Promise.all(checks.map((c) => c.passes(create)));

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, action, failure] of [
    ['other', 'newphone', 'deadend'],
    ['calm', 'close', 'blame'],
    ['abort', 'tap', 'stuck'],
    ['tell', 'removed', 'loop'],
    ['fresh', 'stale', 'old'],
  ]) {
    assert.deepEqual(without(fix, [action]).wrong, [failure], fix);
    assert.deepEqual(without(null, [action]).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, []);
});

test('each thing happens once, and the boxes are locked after the first', () => {
  const state = run(['close', 'calm:on', 'close']);
  assert.equal(can(state).close, false);
  assert.equal(state.calm, false);
  assert.equal(state.log.length, 2);
});

test('start again keeps the boxes and clears the rest', () => {
  const state = run(['calm:on', 'tap', 'restart']);
  assert.equal(state.calm, true);
  assert.deepEqual(state.wrong, []);
  assert.equal(can(state).tap, true);
});

test('the fixed sign in passes every check and the broken one does not', async () => {
  assert.deepEqual(await passing(load(code('fixed'))), checks.map(() => true));
  assert.ok((await passing(load(code('broken')))).filter(Boolean).length <= 1);
});

test('a sign in that forgets on any refusal fails the old challenge check', async () => {
  const weak = code('fixed').replace("if (answer === 'expired') return 'try again';\n      if (answer !== 'unknown') return 'failed';", '');
  assert.equal(await checks[5].passes(load(weak)), false);
});

test('a sign in that never cancels fails the waiting request check', async () => {
  const weak = code('fixed').replaceAll('waiting?.abort();', '');
  assert.equal(await checks[2].passes(load(weak)), false);
});

test('each predict card shows what the demo really does', () => {
  const { passkey } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(passkey.length, 6);
  for (const card of passkey) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
