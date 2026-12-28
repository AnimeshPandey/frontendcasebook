import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, rows, reading, twice } from '../../src/assets/js/studies/scroll-sim.mjs';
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
    'forgets the post at the top': edit('if (saved) ({ posts, waiting, top } = saved);', 'if (saved) ({ posts, waiting } = saved), (top = posts[0]);'),
    'loads again on the way back': edit('if (saved)', 'if (false)'),
    'keeps the screen but not the posts': edit('env.store.set({ posts, waiting, top })', 'env.store.set({ posts: posts.slice(0, 10), waiting, top })'),
    'puts new posts straight in': edit('waiting = [...ids, ...waiting];', 'posts = [...ids, ...posts];'),
    'counts only the latest batch': edit('waiting = [...ids, ...waiting];', 'waiting = [...ids];'),
    'shows new posts but stays put': edit('waiting = [];\n      top = posts[0];', 'waiting = [];'),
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
