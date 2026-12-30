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

const variant = (...swaps) =>
  load(swaps.reduce((out, [from, to]) => {
    assert.ok(out.includes(from), from);
    return out.replace(from, to);
  }, code('fixed')));

test('old timers may be ignored instead of cancelled', async () => {
  const create = variant(
    ['let request;', 'let request;\n  let seq = 0;'],
    ['    cancel();\n    request?.abort();', '    seq++;\n    request?.abort();'],
    ['cancel = env.later(ask, 150);', 'const mine = ++seq;\n      env.later(() => mine === seq && ask(), 150);'],
  );
  assert.deepEqual(await passing(create), [true, true, true, true, true, true]);
});

test('a request is counted for every suggestion shown', () => {
  for (const [actions, asks] of [[['along'], 3], [['through:on', 'along'], 1], [['wait:on', 'along'], 2], [['late'], 1], [['one'], 1]]) assert.equal(run(actions).asks, asks, actions.join(' '));
});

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
    'ignores only until the next request': variant(
      ['let request;', 'let request;\n  let stale;'],
      ['text = now;', 'text = now;\n      stale = true;'],
      ['const asked = text;', 'const asked = text;\n    stale = false;'],
      ['if (mine.signal.aborted) return;', 'if (stale) return;'],
    ),
    'compares only the newest character': edit('full.startsWith(text.slice(from.length))', '(text === from || full[text.length - from.length - 1] === text.at(-1))'),
    'escape leaves the pause running': edit('      drop();\n      return showing;', "      request?.abort();\n      full = '';\n      env.show('');\n      return showing;"),
    'escape ignores without aborting': variant(
      ['let request;', 'let request;\n  let skip;'],
      ['if (mine.signal.aborted) return;', 'if (mine.signal.aborted || mine === skip) return;'],
      ['      drop();\n      return showing;', "      cancel();\n      skip = request;\n      full = '';\n      env.show('');\n      return showing;"],
    ),
    'an old reply replaces the new one': edit("    if (mine.signal.aborted) return;\n    from = asked;\n    full = reply;\n    env.show(rest());", "    from = asked;\n    full = reply;\n    env.show(holds() ? rest() : '');"),
  })) assert.ok((await passing(create)).includes(false), name);
});
