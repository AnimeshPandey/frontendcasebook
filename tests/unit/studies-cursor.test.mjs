import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { run, summary } from '../../src/assets/js/studies/cursor-sim.mjs';
import { load, checks } from '../../src/assets/js/studies/cursor-checks.mjs';

const read = (kind) => fs.readFileSync(`src/_includes/study-code/cursor-${kind}.js`, 'utf8');
const failing = async (code) => {
  const create = load(code);
  const names = [];
  for (const c of checks) if (!(await c.passes(create))) names.push(c.name);
  return names;
};
const at = (actions) => summary(run(actions));

test('sending every move leaves the pointer behind until it catches up', () => {
  assert.deepEqual(at(['point']), { points: 'A', motion: 'late' });
  assert.deepEqual(at(['point', 'wait']), { points: 'C', motion: 'late' });
});

test('a limit that drops the last move points at the wrong layout for good', () => {
  assert.deepEqual(at(['steady:on', 'point', 'wait']), { points: 'B', motion: 'jumps' });
  assert.deepEqual(at(['steady:on', 'last:on', 'point']), { points: 'C', motion: 'jumps' });
  assert.equal(at(['steady:on', 'last:on', 'glide:on', 'point']).motion, 'glides');
});

test('screen positions miss in a scrolled view', () => {
  const good = ['steady:on', 'last:on'];
  assert.equal(at([...good, 'scroll', 'point']).points, 'D');
  assert.equal(at([...good, 'board:on', 'scroll', 'point']).points, 'C');
});

test('scrolling after he points redraws him instead of losing him', () => {
  assert.equal(at(['steady:on', 'last:on', 'point', 'scroll']).points, 'D');
  assert.equal(at(['steady:on', 'last:on', 'board:on', 'point', 'scroll']).points, 'C');
});

test('waiting before pointing does nothing', () => {
  assert.deepEqual(at(['wait']), { points: null, motion: null });
});

test('the starting code fails and the fix passes', async () => {
  assert.ok((await failing(read('broken'))).length >= 5);
  assert.deepEqual(await failing(read('fixed')), []);
});

test('each shortcut fails a check', async () => {
  const fixed = read('fixed');
  const edit = (from, to) => {
    assert.ok(fixed.includes(from), from);
    return fixed.replace(from, to);
  };
  const shortcuts = {
    'sends screen positions': edit('{ x: scrollX + clientX / zoom, y: scrollY + clientY / zoom }', '{ x: clientX, y: clientY }'),
    'paints board positions': edit('env.paint((x - scrollX) * zoom, (y - scrollY) * zoom);', 'env.paint(x, y);'),
    'sends every move': edit('const GAP = 100;', 'const GAP = 0;'),
    'drops the last move': edit('queued = true;\n        env.later(flush, wait);', 'pending = null;'),
    'waits for the pointer to rest': edit('if (queued) return;', 'const mine = (queued = (queued || 0) + 1);\n      env.later(() => mine === queued && flush(), GAP);\n      return;'),
    'sends what it held when it queued': edit('env.later(flush, wait);', 'const held = pending;\n        env.later(() => { pending = held; flush(); }, wait);'),
    'never glides': edit('Math.min(1, (env.now() - receivedAt) / GAP)', '1'),
    'runs past the point': edit('Math.min(1, (env.now() - receivedAt) / GAP)', '(env.now() - receivedAt) / GAP'),
    'jumps to the old target first': edit('from = to ? shown() : point;', 'from = to ?? point;'),
    'always books a second send': edit('if (wait <= 0) flush();', 'if (wait <= 0) {\n        flush();\n        queued = true;\n        env.later(flush, GAP);\n      }'),
    'sends once more after a rest': edit('if (queued) return;', 'const mine = (env.moves = (env.moves || 0) + 1);\n      env.later(() => mine === env.moves && env.send(pending), GAP);\n      if (queued) return;'),
    'flies in from the corner': edit('from = to ? shown() : point;', 'from = to ? shown() : { x: 0, y: 0 };'),
  };
  for (const [name, code] of Object.entries(shortcuts)) assert.ok((await failing(code)).length, name);
});

test('each predict card says what the simulation really does', () => {
  const cards = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8')).cursor;
  assert.ok(cards.length >= 5);
  for (const card of cards) assert.deepEqual(at(card.do), card.shows, card.ask);
});
