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

const BY_DEPTH = `function createThread() {
  const all = new Map();
  const pick = [];
  let next = 1;
  const kids = (p) => [...all.values()].filter((m) => m.parent === p);
  const depth = (id) => (id === null ? -1 : 1 + depth(all.get(id).parent));
  const path = () => {
    const out = [];
    for (let p = null, d = 0; kids(p).length; d += 1) {
      const k = kids(p);
      out.push(k[Math.min(pick[d] ?? k.length - 1, k.length - 1)]);
      p = out.at(-1).id;
    }
    return out;
  };
  const choose = (id) => { pick[depth(id)] = kids(all.get(id).parent).findIndex((m) => m.id === id); };
  function add(parent, role, text) {
    const seen = parent === null || path().some((m) => m.id === parent);
    const id = next++;
    all.set(id, { id, parent, role, text });
    if (seen) choose(id);
    return id;
  }
  return {
    add,
    choose,
    path,
    edit: (id, text) => add(all.get(id).parent, all.get(id).role, text),
    versions: (id) => ({ index: kids(all.get(id).parent).findIndex((m) => m.id === id) + 1, total: kids(all.get(id).parent).length }),
  };
}`;

test('shortcuts do not pass', async () => {
  const shortcuts = {
    'always the newest child': edit('for (let id = shown.get(null); id; id = shown.get(id))', 'const newest = (p) => [...messages.values()].filter((m) => m.parent === p).at(-1)?.id;\n      for (let id = newest(null); id; id = newest(id))'),
    'edit rewrites in place': edit('return add(parent, role, text); // a sibling, not a rewrite', 'messages.get(id).text = text;\n      return id;'),
    'a reply drags the reader to it': edit('shown.set(parent, id);\n    return id;', 'shown.set(parent, id);\n    for (let p = parent; p; p = messages.get(p).parent) shown.set(messages.get(p).parent, p);\n    return id;'),
    'a new message is not shown': edit('shown.set(parent, id);\n    return id;', 'if (!shown.has(parent)) shown.set(parent, id);\n    return id;'),
    'versions counts every message': edit('.filter((m) => m.parent === parent);', ';'),
    'keeps only two versions': edit('messages.set(id, { id, parent, role, text });', 'const same = [...messages.values()].filter((m) => m.parent === parent && m.role === role);\n    if (same.length > 1) messages.delete(same[1].id);\n    messages.set(id, { id, parent, role, text });'),
    'caps the version total': edit('total: all.length', 'total: Math.min(all.length, 2)'),
    'remembers the version by depth': BY_DEPTH,
    'only an edit moves a fork that has a child': edit('shown.set(parent, id);\n    return id;', 'if (!shown.has(parent)) shown.set(parent, id);\n    return id;').replace('return add(parent, role, text); // a sibling, not a rewrite', 'const made = add(parent, role, text);\n      shown.set(parent, made);\n      return made;'),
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
