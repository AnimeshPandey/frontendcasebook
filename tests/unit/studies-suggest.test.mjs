import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/suggest-checks.mjs';
import { run, summary } from '../../src/assets/js/studies/suggest-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/suggest-${name}.js`, 'utf8');
const all = ['latest', 'pause', 'keep', 'compose', 'hold'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['latest', ['type', 'arrive'], 'old'],
    ['pause', ['type'], 'chatty'],
    ['keep', ['type'], 'blink'],
    ['hold', ['type', 'arrive', 'tap'], 'moved'],
    ['compose', ['compose'], 'early'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('a tap needs the right list, and the boxes hold while replies are on the way', () => {
  assert.equal(run(['type', 'arrive', 'tap']).opened, '');
  assert.equal(run(['type', 'latest:on']).latest, false);
  assert.equal(run(['type', 'compose']).q, 'peanut');
  const state = run(['hold:on', 'compose', 'restart']);
  assert.deepEqual([state.hold, state.q, state.searched, state.wrong], [true, 'pe', '', []]);
});

test('the predict cards show what the model does', () => {
  const { suggest } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(suggest.length, 6);
  for (const c of suggest) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
    'no pause': edit('cancel = later(() => ask(value));', 'ask(value);'),
    'never drops the old timer': edit('      cancel();\n', ''),
    'takes any answer': edit('      if (mine.signal.aborted) return;\n', ''),
    'empties while loading': edit('      cancel = later(', '      show([]);\n      cancel = later('),
    'searches mid-composition': edit('!composing && value', 'value'),
    'ignores the finger': edit('if (held) waiting = rows;\n      else show(rows);', 'show(rows);'),
    'forgets what it held': edit('      if (waiting) show(waiting);\n', ''),
    'late answer after clearing': edit('      request?.abort();\n      waiting = null;\n      if (!value) return show([]);', '      waiting = null;\n      if (!value) return show([]);\n      request?.abort();'),
    'asks for nothing': edit('if (!value) return show([]);', 'if (!value) show([]);'),
    'blanks on a cancelled request': edit('      // The old list stays.\n', '      show([]);\n'),
    'keeps a stale held answer': edit('      waiting = null;\n      if (!value)', '      if (!value)'),
    'emptied but still holding': edit('      waiting = null;\n      if (!value) return show([]);\n', '      if (!value) return show([]);\n      waiting = null;\n'),
    'asks for an emptied box': edit('      cancel();\n      request?.abort();\n      waiting = null;\n      if (!value) return show([]);', '      request?.abort();\n      waiting = null;\n      if (!value) return show([]);\n      cancel();'),
  })) assert.ok((await passing(create)).includes(false), name);
});

test('counting requests passes as well as aborting them', async () => {
  const create = load(`function createSuggest(search, show, submit, later) {
    let value = '', latest = 0, held = false, waiting, cancel = () => {};
    return {
      input(next) {
        value = next;
        const mine = ++latest;
        cancel();
        waiting = undefined;
        if (!value) return show([]);
        cancel = later(async () => {
          const rows = await search(value);
          if (mine !== latest) return;
          if (held) waiting = rows; else show(rows);
        });
      },
      enter(composing) { if (!composing) submit(value); },
      hold() { held = true; },
      release() { held = false; if (waiting) show(waiting); waiting = undefined; },
    };
  }`);
  assert.deepEqual(await passing(create), [true, true, true, true, true, true]);
});
