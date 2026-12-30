import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/wall-checks.mjs';
import { run, summary, can } from '../../src/assets/js/studies/wall-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/wall-${name}.js`, 'utf8');
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

const all = ['sizes', 'shortest', 'tie', 'keep'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const everything = ['open', 'arrive', 'tab', 'more', 'turn'];

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['sizes', ['open', 'arrive'], 'jump'],
    ['shortest', ['open', 'arrive', 'tab'], 'order'],
    ['shortest', ['open', 'arrive', 'more'], 'shuffle'],
    ['tie', ['open', 'arrive', 'tab'], 'zigzag'],
    ['keep', ['open', 'arrive', 'turn'], 'lost'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], `${fix} ${failure}`);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with every fix, any order of actions goes right', () => {
  for (const order of [everything, ['open', 'arrive', 'turn', 'more', 'tab'], ['open', 'arrive', 'more', 'tab', 'turn']]) {
    assert.deepEqual(without(null, order).wrong, [], order.join(' '));
  }
  assert.equal(run(['open', 'sizes:on']).sizes, false);
  assert.equal(run(['sizes:on', 'open', 'restart']).sizes, true);
  assert.equal(can(run(['open'])).tab, false);
});

test('the pins the story shows as moved are the ones that moved', () => {
  const broke = run(['sizes:on', 'open', 'arrive', 'more']);
  assert.deepEqual(broke.moved, [3, 4, 5]);
  assert.ok(broke.scroll > 0);
  assert.deepEqual(run(['sizes:on', 'shortest:on', 'open', 'arrive', 'more']).moved, []);
});

test('the predict cards show what the model does', () => {
  const { wall } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(wall.length, 6);
  for (const c of wall) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
    'takes turns instead of the shortest': edit('const column = bottoms.findIndex((b) => b - low <= env.tie);', 'const column = spots.size % columns;'),
    'no tie': edit('b - low <= env.tie', 'b === low'),
    'every column is a tie': edit('b - low <= env.tie', 'true'),
    'lays everything out again on add': edit('      more.forEach(put);', '      bottoms = Array(columns).fill(0);\n      [...items].sort((a, b) => b.height - a.height).forEach(put);'),
    'keeps the old width': edit('      width = nextWidth;\n', ''),
    'keeps the old scroll number': edit('      env.scrollTo(Math.max(0, Math.round(after.top - above + through * after.height)));', ''),
    'jumps to the top of the picture': edit('after.top - above + through * after.height', 'after.top'),
    'sizes as squares': edit('Math.round((width * item.height) / item.width)', 'width'),
    'no gap': edit('top + height + env.gap', 'top + height'),
    'gap fixed at 10': edit('top + height + env.gap', 'top + height + 10'),
    'tie fixed at 8': edit('b - low <= env.tie', 'b - low <= 8'),
    'tie excludes the edge': edit('b - low <= env.tie', 'b - low < env.tie'),
    'no rounding': edit('Math.round((width * item.height) / item.width)', '(width * item.height) / item.width'),
    'keeps the old pixels of the picture': edit('through * after.height', 'through * before.height'),
    'forgets the gap above': edit('after.top - above + through', 'after.top + through'),
    'scrolls below zero': edit('Math.max(0, Math.round(after.top - above + through * after.height))', 'Math.round(after.top - above + through * after.height)'),
  })) assert.ok((await passing(create)).includes(false), name);
});
