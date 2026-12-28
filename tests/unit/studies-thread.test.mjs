import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checks, load } from '../../src/assets/js/studies/thread-checks.mjs';
import { run, path } from '../../src/assets/js/studies/chat-sim.mjs';

const code = (name) => fs.readFileSync(new URL(`../../src/_includes/study-code/thread-${name}.js`, import.meta.url), 'utf8');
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

test('the tree passes every check', async () => {
  assert.deepEqual(await failing(code('fixed')), []);
});

test('the flat list passes only order and one branch', async () => {
  assert.deepEqual(await failing(code('broken')), [checks[1], checks[3], checks[4], checks[5]].map((c) => c.name));
});

test('shortcuts do not pass', async () => {
  const shortcuts = {
    'always the newest child': edit('for (let id = shown.get(null); id; id = shown.get(id))', 'const newest = (p) => [...messages.values()].filter((m) => m.parent === p).at(-1)?.id;\n      for (let id = newest(null); id; id = newest(id))'),
    'edit rewrites in place': edit('return add(parent, role, text); // a sibling, not a rewrite', 'messages.get(id).text = text;\n      return id;'),
    'a reply drags the reader to it': edit('shown.set(parent, id);\n    return id;', 'shown.set(parent, id);\n    for (let p = parent; p; p = messages.get(p).parent) shown.set(messages.get(p).parent, p);\n    return id;'),
    'a new message is not shown': edit('shown.set(parent, id);\n    return id;', 'if (!shown.has(parent)) shown.set(parent, id);\n    return id;'),
    'versions counts every message': edit('.filter((m) => m.parent === parent);', ';'),
  };
  for (const [name, src] of Object.entries(shortcuts)) assert.ok((await failing(src)).length, name);
});

test('every predict card answer is what the simulation does', () => {
  const cards = JSON.parse(fs.readFileSync(new URL('../../src/_data/studyCards.json', import.meta.url), 'utf8')).chat;
  assert.ok(cards.length >= 5);
  for (const card of cards) {
    const s = run(card.do);
    assert.deepEqual({ stored: s.msgs.length, onScreen: path(s).length }, card.shows, card.ask);
  }
});
