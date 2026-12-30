import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/ghost-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/ghost-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/ghost-${name}.js`, 'utf8');
const all = ['through', 'match', 'wait', 'tab', 'word'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['pause', 'along', 'late', 'burst', 'leave', 'one'];
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['through', ['pause', 'along'], 'gone'],
    ['match', ['late'], 'stale'],
    ['wait', ['burst'], 'flood'],
    ['tab', ['leave'], 'trap'],
    ['word', ['one'], 'all'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order goes right', () => {
  for (const order of [everything, [...everything].reverse()]) assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  assert.equal(run(['pause', 'wait:on']).wait, false);
  assert.equal(run(['wait:on', 'burst', 'restart']).wait, true);
  assert.equal(can(run(['pause'])).pause, false);
});

test('the predict cards show what the model does', () => {
  const { ghost } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(ghost.length, 6);
  for (const c of ghost) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
    'asks again while the typing matches': edit('if (holds()) return env.show(rest());', ''),
    'no pause': edit('cancel = env.later(ask, 150);', 'ask();'),
    'pause too short': edit('env.later(ask, 150)', 'env.later(ask, 10)'),
    'pause not restarted': edit('    cancel();\n', ''),
    'does not abort': edit('    request?.abort();\n', ''),
    'shows an aborted answer': edit('    if (mine.signal.aborted) return;\n', ''),
    'keeps it after the text stops matching': edit(' && full.startsWith(text.slice(from.length))', ''),
    'tab always takes the key': edit("      if (!holds()) return false;\n      env.accept(rest());\n      return true;", "      if (holds()) env.accept(rest());\n      return true;"),
    'escape does not cancel': edit('      drop();\n      return showing;', "      full = '';\n      env.show('');\n      return showing;"),
    'escape always claims the key': edit('return showing;', 'return true;'),
    'a word takes its trailing space': edit('/^\\s*(\\w+|[^\\w\\s]+|)/', '/^\\s*(\\w+|[^\\w\\s]+|)\\s*/'),
    'a word takes the marks too': edit('/^\\s*(\\w+|[^\\w\\s]+|)/', '/^\\s*\\S*/'),
  })) assert.ok((await passing(create)).includes(false), name);
});
