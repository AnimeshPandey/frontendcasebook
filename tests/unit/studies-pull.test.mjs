import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/pull-checks.mjs';
import { run, summary, NOTICES } from '../../src/assets/js/studies/pull-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/pull-${name}.js`, 'utf8');
const all = ['arm', 'contain', 'keep', 'recover', 'button'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['arm', ['read', 'back'], 'mid'],
    ['contain', ['pull'], 'page'],
    ['keep', ['pull', 'read', 'arrive'], 'moved'],
    ['recover', ['pull', 'drop'], 'stuck'],
    ['button', ['tap'], 'nopull'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with the fix, they stay on the line they were reading', () => {
  const state = run(['contain:on', 'keep:on', 'pull', 'read', 'arrive']);
  assert.equal(state.items[state.top], NOTICES[3]);
  assert.equal(state.note, '2 new notices');
});

test('a second ask sends nothing, and the boxes hold while one is running', () => {
  const state = run(['contain:on', 'button:on', 'tap', 'tap', 'keep:on']);
  assert.equal(state.asked, 1);
  assert.equal(state.keep, false);
});

test('a reload loses the request on the way, and says so', () => {
  const state = run(['read', 'back', 'pull']);
  assert.deepEqual([state.busy, state.last], [false, 'lost']);
});

test('start again keeps the boxes and forgets the rest', () => {
  const state = run(['contain:on', 'pull', 'arrive', 'restart']);
  assert.equal(state.contain, true);
  assert.deepEqual(state.items, NOTICES);
  assert.deepEqual(summary(state), { asked: 0, reply: true, spinner: false, wrong: [] });
});

test('the predict cards show what the model does', () => {
  const { pull } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(pull.length, 6);
  for (const c of pull) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
});

test('the starting code passes one check and the solution passes all six', async () => {
  assert.deepEqual(await passing(load(code('broken'))), [true, false, false, false, false, false]);
  assert.deepEqual(await passing(load(code('fixed'))), [true, true, true, true, true, true]);
});

const edit = (from, to) => {
  assert.ok(code('fixed').includes(from), from);
  return load(code('fixed').replace(from, to));
};

test('near misses are rejected', async () => {
  for (const [name, create] of Object.entries({
    'refreshes while still dragging': edit('if (from !== null) distance = y - from;', 'if (from !== null) { distance = y - from; if (distance > 60) refresh(); }'),
    'any short pull counts': edit('distance > 60', 'distance > 0'),
    'remembers the furthest point': edit('distance = y - from;', 'distance = Math.max(distance, y - from);'),
    'starts from anywhere': edit('from = view.top <= 0 ? y : null;', 'from = y;'),
    'checks the top only at release': load(code('fixed').replace('from = view.top <= 0 ? y : null;', 'from = y;').replace('from !== null && distance', 'view.top === 0 && distance')),
    'threshold too high': edit('distance > 60', 'distance > 90'),
    'threshold too low': edit('distance > 60', 'distance >= 60'),
    'distance kept from the last pull': edit("      distance = 0;\n    },", '    },'),
    'a message after success': edit('      view.add(items);\n', "      view.add(items);\n      view.error('Could not refresh. Try again');\n"),
    'no one-at-a-time': edit('if (busy) return;', ''),
    'stays busy after a failure': edit('    } finally {\n      busy = false;', '      return;\n    } finally {'),
    'spinner left on': edit('view.spinner(false);\n    }', '}'),
    'old message left up': edit("view.error('');", ''),
    'place lost': edit('if (top > 0) view.top = top + view.height - height;', ''),
    'jumps even at the top': edit('if (top > 0) view.top', 'view.top'),
    'adds twice where the browser anchors': edit('view.top = top + view.height - height;', 'view.top += view.height - height;'),
  })) assert.ok((await passing(create)).includes(false), name);
});
