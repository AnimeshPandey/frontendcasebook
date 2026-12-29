import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/eta-checks.mjs';
import { run, summary, minutes } from '../../src/assets/js/studies/eta-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/eta-${name}.js`, 'utf8');
const all = ['ask', 'left', 'steady', 'why', 'honest'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['ask', ['order', 'away'], 'drift'],
    ['left', ['fast:on', 'order'], 'clock'],
    ['steady', ['order', 'wobble'], 'flicker'],
    ['why', ['order', 'detour'], 'jump'],
    ['honest', ['order', 'quiet'], 'guess'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('each thing happens once, and the count never goes below zero', () => {
  assert.equal(run(['order', 'away', 'away']).away, 0);
  assert.equal(run(['order', 'ask:on']).ask, false);
  const done = run(['order', 'away', 'quiet', 'detour', 'wobble']);
  assert.ok(done.shown >= 0 && done.away >= 0);
  assert.equal(minutes(0), 'Arriving now');
  assert.equal(run(['ask:on', 'order', 'restart']).ask, true);
});

test('the story says what the demo shows', () => {
  assert.equal(run(['order', 'away']).shown, 11);
  assert.equal(run(['fast:on', 'ask:on', 'order']).shown, 7);
  assert.equal(run(['order', 'detour']).shown, 20);
  assert.equal(run(['order', 'quiet']).shown, 7);
});

test('the predict cards show what the model does', () => {
  const { eta } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(eta.length, 6);
  for (const c of eta) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code fails and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [false, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'uses the arrival time and the wall clock': edit('const next = env.now() + secondsLeft * 1000;', 'const next = env.now() + (arguments[0].arriveAt - env.wall());'),
    'takes every estimate': edit('if (moved === null || moved >= 90000) end = next;', 'end = next;'),
    'ignores big changes too': edit('if (moved === null || moved >= 90000) end = next;', 'if (moved === null) end = next;'),
    'no reason': edit("reason || 'changed'", "'changed'"),
    'never stale': edit('const quiet = env.now() - heard > 120000;', 'const quiet = false;'),
    'stale but still counting': edit('const at = quiet ? heard + 120000 : env.now();', 'const at = env.now();'),
    'small news is not news': edit('    heard = env.now();\n', '    if (moved === null || moved >= 90000) heard = env.now();\n'),
    'does not ask': edit('update(await env.ask());', 'draw();'),
    'below zero': edit('Math.max(0, Math.ceil((end - at) / 60000))', 'Math.ceil((end - at) / 60000)'),
    'rounds down': edit('Math.ceil(', 'Math.floor('),
  })) assert.ok((await passing(create)).includes(false), name);
});
