import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, rows, reading, shownPost, twice } from '../../src/assets/js/studies/scroll-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/scroll-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/scroll-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};

test('every post scrolled past stays in the page unless only near rows are kept', () => {
  assert.equal(rows(run(['scroll', 'scroll', 'scroll'])), 130);
  assert.equal(rows(run(['window:on', 'scroll', 'scroll', 'scroll'])), 12);
});

test('going back starts again at the top unless the feed was kept', () => {
  const lost = run(['scroll', 'open', 'back']);
  assert.equal(reading(lost), 1000);
  const kept = run(['keep:on', 'scroll', 'open', 'back']);
  assert.equal(reading(kept), reading(run(['scroll'])));
});

test('new posts push the one being read away unless they wait', () => {
  const read = reading(run(['scroll']));
  assert.notEqual(reading(run(['scroll', 'new'])), read);
  assert.equal(reading(run(['hold:on', 'scroll', 'new'])), read);
});

test('paging by number repeats posts when new ones are held back', () => {
  assert.equal(twice(run(['hold:on', 'scroll', 'new', 'scroll'])), 5);
  assert.equal(twice(run(['hold:on', 'cursor:on', 'scroll', 'new', 'scroll'])), 0);
});

test('the shipped code passes one check and the fix passes all six', async () => {
  assert.equal((await failing(read('broken'))).length, 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const edit = (from, to) => {
    const code = read('fixed');
    assert.ok(code.includes(from), from);
    return code.replace(from, to);
  };
  const shortcuts = {
    'pages by how many it has': edit('env.fetch({ after: posts.at(-1) })', 'env.fetch({ offset: posts.length })'),
    'keeps every row': edit('posts.slice(Math.max(0, i - NEAR), i + NEAR)', 'posts'),
    'always shows the first rows': edit('posts.slice(Math.max(0, i - NEAR), i + NEAR)', 'posts.slice(0, 20)'),
    'forgets the post at the top': edit('({ posts, waiting, top } = saved);', '({ posts, waiting } = saved);\n        top = posts[0];'),
    'loads again on the way back': edit('if (saved) {', 'if (false) {'),
    'keeps the screen but not the posts': edit('env.store.set({ posts, waiting, top })', 'env.store.set({ posts: posts.slice(0, 10), waiting, top })'),
    'puts new posts straight in': edit('arrived: add,', 'arrived(ids) { posts = [...ids, ...posts]; save(); },'),
    'counts only the latest batch': edit('arrived: add,', 'arrived(ids) { waiting = [...ids]; save(); },'),
    'shows new posts but stays put': edit('waiting = [];\n      top = posts[0];', 'waiting = [];'),
    'saves only the rows on screen': edit('env.store.set({ posts, waiting, top })', 'env.store.set({ posts: posts.slice(Math.max(0, posts.indexOf(top) - 10), posts.indexOf(top) + 10), waiting, top })'),
    'drops what was scrolled past': edit('top = id;\n      save();', 'posts = posts.slice(Math.max(0, posts.indexOf(id) - 10));\n      top = id;\n      save();'),
    'never saves the waiting posts': edit('env.store.set({ posts, waiting, top })', 'env.store.set({ posts, waiting: [], top })'),
    'puts new posts at the bottom': edit('posts = [...waiting, ...posts];\n      waiting = [];\n      top = posts[0];', 'top = waiting[0];\n      posts = [...posts, ...waiting];\n      waiting = [];').replace('after: posts.at(-1)', 'after: Math.min(...posts)'),
    'counts a redelivered post twice': edit('ids.filter((id) => !held.has(id) && !(id < posts[0]))', 'ids'),
    'never looks for newer posts on return': edit('env.fetch({ offset: 0 }).then(add, () => {});', ''),
    'no guard on a second call': edit('loading ??=', 'loading ='),
    'stays locked after a failure': edit('.finally(() => {\n          loading = null;\n        });', '.then(() => {\n          loading = null;\n        });'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.notDeepEqual(await failing(code), [], name);
});

test('paging by number and dropping repeats still skips posts, and is failed', async () => {
  const code = read('fixed')
    .replace('env.fetch({ after: posts.at(-1) })', 'env.fetch({ offset: posts.length })')
    .replace('posts = [...posts, ...next];', 'posts = [...new Set([...posts, ...next])];');
  assert.ok((await failing(code)).includes('The next page carries on below the last post, whatever was added or removed'));
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).scroll;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ rows: rows(s), twice: twice(s) }, card.shows, card.ask);
  }
});

test('asking the server again when showing new posts is not failed', async () => {
  const code = read('fixed').replace('showNew() {', 'async showNew() {').replace('posts = [...waiting, ...posts];', 'const fresh = await env.fetch({ offset: 0 });\n      posts = [...new Set([...fresh, ...waiting, ...posts])].sort((a, b) => b - a);');
  assert.deepEqual(await failing(code), []);
});

test('the post he opened stays the post he opened', () => {
  const opened = reading(run(['scroll']));
  assert.equal(shownPost(run(['scroll', 'open', 'new'])), opened);
  assert.equal(reading(run(['keep:on', 'scroll', 'open', 'new', 'back'])), opened);
});

test('odd orders keep the list in order and every post real', () => {
  const mixed = run(['hold:on', 'new', 'hold:off', 'new']);
  assert.deepEqual(mixed.posts, [...mixed.posts].sort((a, b) => b - a));
  assert.ok(run(Array(30).fill('scroll')).posts.every((id) => id > 0));
  const after = run(['hold:on', 'scroll', 'new', 'scroll', 'cursor:on', 'scroll']);
  assert.equal(after.log.filter((e) => e.text.includes('a second time')).length, 1);
});
