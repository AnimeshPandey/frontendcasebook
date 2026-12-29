import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary, wrong, cut } from '../../src/assets/js/studies/seek-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/seek-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/seek-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const late = ['move:270', 'move:150', 'arrive:s1', 'arrive:s2'];

test('dragging fetches video only when there are no sheets', () => {
  assert.equal(run(['move:130', 'move:200', 'move:270']).video, 3);
  const sheets = run(['sheets:on', 'move:130', 'move:200', 'move:270']);
  assert.equal(sheets.video, 0);
  assert.equal(run(['sheets:on', 'move:130', 'move:200', 'move:270', 'release']).video, 1);
  assert.equal(sheets.pending.length, 2);
});

test('a late sheet draws the wrong moment until the box follows the finger', () => {
  assert.equal(wrong(run(['sheets:on', ...late])), true);
  assert.equal(wrong(run(['sheets:on', 'match:on', ...late])), false);
});

test('the box leaves the player near the ends until it is held inside', () => {
  assert.equal(cut(run(['sheets:on', 'move:470'])), true);
  assert.equal(cut(run(['sheets:on', 'clamp:on', 'move:470'])), false);
  assert.equal(cut(run(['sheets:on', 'move:270'])), false);
  for (const [at, out] of [[80, true], [90, false], [390, false], [400, true]]) assert.equal(cut(run(['sheets:on', `move:${at}`])), out, at);
});

test('a video seek that was replaced does not move the screen', () => {
  assert.equal(run(['move:130', 'move:270', 'arrive:v130']).screen, 0);
  assert.equal(run(['move:130', 'move:270', 'arrive:v130', 'arrive:v270']).screen, 270);
});

test('a box that was ticked stays for the next go', () => {
  assert.equal(run(['match:on', 'sheets:on', 'move:270', 'restart']).match, true);
  assert.equal(run(['move:270', 'release', 'arrive']).at, null);
});

test('the starting code fails and the fix passes', async () => {
  assert.equal((await failing(read('broken'))).length, checks.length);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replaceAll(from, to);
  };
  const shortcuts = {
    'forgets the last second': edit('Math.min(time, env.duration - 1)', 'time'),
    'waits for a picture': edit('env.show(picture(time));', 'if (picture(time).from !== null) env.show(picture(time));'),
    'has no blurry sheet': edit("want('all');", ''),
    'asks every time': edit('if (asked.has(name)) return;', ''),
    'never tries again': edit('() => asked.delete(name)', '() => {}'),
    'draws where it was asked': edit('want(Math.floor(inside(time) / 120));', 'want(Math.floor(inside(time) / 120), time);').replace('function want(name) {', 'function want(name, asked_at) {').replace('env.show(picture(at));', 'env.show(picture(asked_at ?? at));'),
    'seeks while dragging': edit('at = time;', 'at = time;\n      env.seek(time);'),
    'draws after letting go': edit('if (at !== null) env.show(picture(at));', 'env.show(picture(at ?? 0));'),
    'leaves the box open': edit('env.show(null);', ''),
    'seeks on every release': edit('if (at === null) return;', ''),
    'blurry beats sharp': edit('if (have.has(sheet)) return', "if (have.has(sheet) && !have.has('all')) return"),
    'dead after one release': edit('move(time) {', 'move(time) {\n      if (this.done) return;').replace('env.seek(at);', 'this.done = true;\n      env.seek(at);'),
    'draws a sheet not in': edit('if (at !== null) env.show(picture(at));', "if (at !== null) env.show(name === 'all' ? picture(at) : { time: at, from: Math.floor(inside(at) / 120), tile: Math.floor(inside(at) / 10) % 12 });"),
    'never retries the blurry sheet': edit('() => asked.delete(name)', "() => { if (name !== 'all') asked.delete(name); }"),
    'draws a failed sheet': edit('() => asked.delete(name)', '() => { asked.delete(name); have.add(name); }'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).seek;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(summary(run(card.do)), card.shows, card.ask);
});
