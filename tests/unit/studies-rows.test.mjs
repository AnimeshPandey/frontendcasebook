import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary } from '../../src/assets/js/studies/rows-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/rows-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/rows-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('each row ranked alone repeats the strongest title', () => {
  assert.deepEqual(summary(run(['open'])), { phase: 'ready', cards: 9, different: 6, empty: 0, opened: null });
  assert.equal(summary(run(['once:on', 'open'])).different, 9);
});

test('a new account gets empty headings until popular titles fill them', () => {
  assert.equal(summary(run(['once:on', 'new', 'open'])).empty, 2);
  const filled = summary(run(['once:on', 'cold:on', 'new', 'open']));
  assert.deepEqual([filled.empty, filled.cards, filled.different], [0, 9, 9]);
  assert.equal(summary(run(['cold:on', 'new', 'open'])).different, 3);
});

test('one slow row blanks the screen unless rows are sent as they are ready', () => {
  assert.equal(summary(run(['slow', 'open'])).cards, 0);
  assert.equal(run(['slow', 'open', 'wait']).ms, 3000);
  assert.equal(summary(run(['stream:on', 'slow', 'open'])).cards, 6);
  assert.equal(run(['stream:on', 'slow', 'open']).ms, 200);
});

test('a late row moves the tap target unless its place was held', () => {
  const moved = run(['once:on', 'stream:on', 'slow', 'open', 'tap']);
  assert.notEqual(moved.opened, moved.aimed);
  const held = run(['once:on', 'stream:on', 'hold:on', 'slow', 'open', 'tap']);
  assert.equal(held.opened, held.aimed);
});

test('a tap the late row slid under is never called a success', () => {
  for (const extra of [['new'], ['cold:on', 'new']]) {
    const s = run(['stream:on', ...extra, 'slow', 'open', 'tap']);
    assert.equal(s.slid, true);
    assert.equal(s.log.at(-1).kind, 'bad');
  }
  assert.equal(run(['stream:on', 'hold:on', 'slow', 'open', 'tap']).log.at(-1).kind, 'ok');
});

test('kept places show even while every row is waited for', () => {
  assert.equal(run(['hold:on', 'slow', 'open']).rows.filter((r) => r.held).length, 3);
});

test('nothing changes while rows are still on their way', () => {
  const loading = run(['slow', 'open', 'once:on', 'new', 'tap', 'open']);
  assert.deepEqual([loading.once, loading.new, loading.phase, loading.opened], [false, false, 'loading', null]);
});

test('the starting code fails and the fix passes', async () => {
  assert.ok((await failing(read('broken'))).length >= 4);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'only removes repeats inside a row': edit('picked.forEach((title) => used.add(title));\n', ''),
    'slices before removing repeats': edit('.filter((title) => !used.has(title)).slice(0, env.size)', '.slice(0, env.size).filter((title) => !used.has(title))'),
    'repeats popular titles': edit('take(env.popular)', 'env.popular.slice(0, env.size)'),
    'leaves the heading empty': edit('if (own.length)', 'if (true)'),
    'holds only when the row arrives': edit('env.hold(slot);\n        let done', 'let done').replace('const own = take(titles);', 'env.hold(slot);\n          const own = take(titles);'),
    'never gives up': edit('env.later(() => draw([]), 2000);', ''),
    'gives up at once': edit('2000);', '100);'),
    'gives up too late': edit('2000);', '10000);'),
    'ignores failures': edit('() => draw([]));\n        env.later', '() => {});\n        env.later').replace('env.later(() => draw([]), 2000);', ''),
    'draws again when the slow row lands': edit('if (done) return;', ''),
    'waits for the rows above': edit('row.load().then(draw, () => draw([]));', 'const mine = row.load().catch(() => []);\n        this.before = Promise.all([this.before, mine]);\n        this.before.then(([, titles]) => draw(titles));'),
    'remembers titles from the last open': edit('      const used = new Set();\n', '      const used = (this.used ??= new Set());\n'),
    'makes every row wait for the first': edit('row.load().then(draw, () => draw([]));', 'const mine = row.load().catch(() => []);\n        if (slot === 0) this.first = mine;\n        Promise.all([this.first, mine]).then(([, titles]) => draw(titles));'),
    'takes popular titles without looking': edit('take(env.popular)', 'env.popular.slice((this.n ??= 0), (this.n += env.size))'),
    'puts popular titles under a personal heading': edit("env.show(slot, 'Popular now', take(env.popular))", 'env.show(slot, row.name, take(env.popular))'),
    'allows a repeat inside one row': edit('[...new Set(list)]', 'list'),
    'starts the clock only when a row answers': edit('        env.later(() => draw([]), 2000);\n', '').replace('row.load().then(draw, () => draw([]));', 'const arm = () => this.armed || ((this.armed = true), env.later(() => this.drawers.forEach((d) => d([])), 2000));\n        (this.drawers ??= []).push(draw);\n        row.load().then((t) => { arm(); draw(t); }, () => { arm(); draw([]); });'),
    'blanks a drawn row again': edit('env.later(() => draw([]), 2000);', 'env.later(() => { draw([]); env.hold(slot); }, 2000);'),
    'loads one row after another': edit('row.load().then(draw, () => draw([]));', 'this.chain = (this.chain ?? Promise.resolve()).then(() => row.load().then(draw, () => draw([])));'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).rows;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
