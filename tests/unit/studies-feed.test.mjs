import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, scoresAfter, skipped } from '../../src/assets/js/studies/feed-sim.mjs';
import { checks, load } from '../../src/assets/js/studies/feed-checks.mjs';

const EARLY = ['next', 'arrive', 'hide', 'next', 'next'];
const LATE = ['next', 'hide', 'arrive', 'next', 'next'];
const PAGING = ['check:on', 'next', 'arrive', 'hide', 'next', 'arrive', 'next', 'next'];

test('a page fetched before the tap still carries the scores', () => {
  assert.equal(scoresAfter(run(EARLY)), 1);
});

test('emptying the queue works only if the page had already landed', () => {
  assert.equal(scoresAfter(run(['clear:on', ...EARLY])), 0);
  assert.equal(scoresAfter(run(['clear:on', ...LATE])), 1);
  assert.equal(scoresAfter(run(['check:on', ...LATE])), 0);
});

test('page numbers skip three posts once the server drops a topic', () => {
  assert.deepEqual(skipped(run(PAGING)), [7, 9, 10]);
  assert.deepEqual(skipped(run(['cursor:on', ...PAGING])), []);
});

test('the marked post keeps its place and undo brings the topic back', () => {
  const s = run(['check:on', 'next', 'hide', 'arrive', 'next', 'undo', 'next']);
  assert.deepEqual(s.shown, [1, 2, 3, 4]);
  assert.deepEqual(s.marked, []);
});

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/feed-${name}.js`, import.meta.url), 'utf8');
const failing = async (src) => {
  const bad = [];
  for (const c of checks) if (!(await c.passes(load(src)))) bad.push(c.name);
  return bad;
};
const edit = (from, to) => {
  const src = code('fixed');
  assert.ok(src.includes(from), from);
  return src.replace(from, () => to);
};

test('the fixed feed passes every check', async () => {
  assert.deepEqual(await failing(code('fixed')), []);
});

test('the broken feed passes only the order check', async () => {
  assert.deepEqual(await failing(code('broken')), checks.slice(1).map((c) => c.name));
});

test('shortcuts do not pass', async () => {
  const shortcuts = {
    'deletes what is queued instead of filtering': edit("server.signal(topic, false);", "server.signal(topic, false);\n      for (let i = loaded.length - 1; i >= 0; i -= 1) if (loaded[i].topic === topic && !shown.includes(loaded[i])) loaded.splice(i, 1);"),
    'filters only when a page lands': edit("find((p) => !shown.includes(p) && !unwanted(p.topic))", "find((p) => !shown.includes(p))").replace('loaded.push(...items);', 'loaded.push(...items.filter((p) => !unwanted(p.topic)));'),
    'asks by page number': edit('server.page({ after: loaded.at(-1)?.id })', 'server.page({ number: (pages += 1) })').replace('let loading = null;', 'let loading = null;\n  let pages = 0;'),
    'asks twice at once': edit('loading ??=', 'loading ='),
    'drops the marked post from the screen': edit("return shown.map(", "return shown.filter((p) => !marked.has(p.id)).map("),
    'forgets to tell the server': edit('server.signal(topic, false);', ''),
    'never takes the signal back': edit('if (!unwanted(topic)) server.signal(topic, true);', ''),
    'knows only about cricket': edit('!unwanted(p.topic));', "!(marked.size && p.topic === 'cricket'));"),
    'throws late posts away': edit('.then(({ items }) => { loaded.push(...items); })', '.then(({ items }) => { cursor = items.at(-1)?.id ?? cursor; loaded.push(...items.filter((p) => !unwanted(p.topic))); })').replace('after: loaded.at(-1)?.id', 'after: cursor').replace('let loading = null;', 'let loading = null;\n  let cursor;'),
    'undo clears every mark of that topic': edit('if (!marked.delete(id)) return;', 'for (const [key, value] of marked) if (value === topic) marked.delete(key);'),
    'one mark at a time': edit('marked.set(id, topic);', 'marked.clear();\n      marked.set(id, topic);'),
    'a failed load jams the feed': edit('.then(({ items }) => { loaded.push(...items); })\n        .finally(() => { loading = null; });', '.then(({ items }) => { loaded.push(...items); loading = null; });'),
  };
  for (const [name, src] of Object.entries(shortcuts)) assert.ok((await failing(src)).length, name);
});

test('other correct shapes pass too', async () => {
  const prefetching = edit('return {\n    load() {', 'const api = {\n    load() {')
    .replace('if (post) shown.push(post);', 'if (post) shown.push(post);\n      if (loaded.filter((p) => !shown.includes(p) && !unwanted(p.topic)).length < 2) api.load();')
    .replace(/  };\n}\n$/, '  };\n  return api;\n}\n');
  assert.deepEqual(await failing(prefetching), []);
  const heldPile = `function createFeed(server) {
    let queue = [], held = [], loading = null, cursor;
    const shown = [], marked = new Map();
    const unwanted = (topic) => [...marked.values()].includes(topic);
    return {
      load() {
        loading ??= server.page({ after: cursor })
          .then(({ items }) => { cursor = items.at(-1)?.id ?? cursor; queue.push(...items); })
          .finally(() => { loading = null; });
        return loading;
      },
      next() {
        while (queue.length) {
          const post = queue.shift();
          if (unwanted(post.topic)) held.push(post);
          else { shown.push(post); return post; }
        }
        return null;
      },
      hide(id) { const { topic } = shown.find((p) => p.id === id); marked.set(id, topic); server.signal(topic, false); },
      undo(id) {
        const topic = marked.get(id);
        if (!marked.delete(id) || unwanted(topic)) return;
        server.signal(topic, true);
        queue.push(...held.filter((p) => !unwanted(p.topic)));
        held = held.filter((p) => unwanted(p.topic));
      },
      screen() { return shown.map((p) => ({ id: p.id, marked: marked.has(p.id) })); },
    };
  }`;
  assert.deepEqual(await failing(heldPile), []);
});

test('the closing instructions show what they promise', () => {
  const late = ['next', 'hide', 'arrive', 'next', 'next'];
  assert.equal(scoresAfter(run(late)), 1);
  assert.equal(scoresAfter(run(['clear:on', ...late])), 1);
  assert.equal(scoresAfter(run(['check:on', ...late])), 0);
  assert.deepEqual(skipped(run(['check:on', 'next', 'arrive', 'hide', 'next', 'arrive'])), [7, 9, 10]);
});

test('taking back one of two marks says the topic is still off', () => {
  const s = run(['next', 'hide', 'arrive', 'next', 'next', 'hide', 'undo']);
  assert.equal(s.log.at(-1), 'Took back one mark: cricket stays off');
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).feed;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ scores: scoresAfter(s), skipped: skipped(s).length }, card.shows, card.ask);
  }
});
