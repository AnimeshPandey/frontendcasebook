import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/map-checks.mjs';
import { run, summary, count, names, view } from '../../src/assets/js/studies/map-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/map-${name}.js`, 'utf8');
const all = ['drop', 'scale', 'cache', 'retry', 'place'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['drop', ['fling', 'wait'], 'queue'],
    ['scale', ['zoom'], 'blank'],
    ['cache', ['fling', 'wait', 'back'], 'again'],
    ['retry', ['tunnel', 'fling', 'signal'], 'stuck'],
    ['place', ['zoom'], 'names'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong.filter((w) => fix !== 'drop' || w === failure), [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('with every fix, each screen ends sharp', () => {
  for (const actions of [['fling', 'wait'], ['zoom', 'wait'], ['fling', 'wait', 'back'], ['tunnel', 'fling', 'signal', 'wait']]) {
    const state = run([...all.map((f) => `${f}:on`), ...actions]);
    assert.equal(count(state).sharp, view(state).length, actions.join());
  }
  assert.equal(names(run(['place:on', 'scale:on', 'zoom'])).length, 3);
});

test('the boxes hold while tiles are waiting, and start again keeps them', () => {
  assert.equal(run(['zoom', 'place:on']).place, false);
  const state = run(['place:on', 'zoom', 'wait', 'restart']);
  assert.equal(state.place, true);
  assert.deepEqual(summary(state), { sharp: 9, waiting: 0, wrong: [] });
});

test('the predict cards show what the model does', () => {
  const { map } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(map.length, 6);
  for (const c of map) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
    'asks while loading': edit('if (!loading.has(key)) load(key);', 'load(key);'),
    'keeps nothing': edit('      kept.set(key, tile);\n', ''),
    'never cancels': edit('        control.abort();\n        loading.delete(key);\n', ''),
    'cancels everything': edit('        if (inView.has(key)) continue;\n', ''),
    'draws after leaving': edit('if (inView.has(key)) draw(key, tile);', 'draw(key, tile);'),
    'remembers failures as loading': edit('    } finally {\n      if (loading.get(key) === control) loading.delete(key);\n    }', '      return;\n    }\n    loading.delete(key);'),
    'no stand-in': edit('if (parent) draw(key, parent, true);', ''),
    'stand-in not marked': edit('draw(key, parent, true)', 'draw(key, parent)'),
    'stand-in from the same level': edit('`${z - 1}/${x >> 1}/${y >> 1}`', '`${z}/${x >> 1}/${y >> 1}`'),
    'parent not rounded': edit('${x >> 1}/${y >> 1}', '${x / 2}/${y / 2}'),
    'forgets what left': edit('inView = new Set(keys);\n', 'inView = new Set(keys);\n      for (const k of [...kept.keys()]) if (!inView.has(k)) kept.delete(k);\n'),
    'draws all it keeps': edit('      for (const key of keys) {\n', '      for (const [k, t] of kept) draw(k, t);\n      for (const key of keys) {\n'),
    'retries at once': edit('    } catch {\n', '    } catch {\n      if (inView.has(key)) setTimeout(() => load(key));\n'),
    'an old request forgets the new one': edit('if (loading.get(key) === control) loading.delete(key);', 'loading.delete(key);'),
  })) assert.ok((await passing(create)).includes(false), name);
});

test('a cache of promises passes too', async () => {
  const create = load(`function createMap(fetchTile, draw) {
    const cache = new Map();
    let view = new Set();
    return { look(keys) {
      view = new Set(keys);
      for (const [key, e] of cache) if (!view.has(key) && !('tile' in e)) { e.control.abort(); cache.delete(key); }
      for (const key of keys) {
        let e = cache.get(key);
        if (!e) {
          const entry = e = { control: new AbortController() };
          cache.set(key, entry);
          entry.promise = fetchTile(key, entry.control.signal).then((tile) => (entry.tile = tile));
          entry.promise.catch(() => { if (cache.get(key) === entry) cache.delete(key); });
        }
        if ('tile' in e) { draw(key, e.tile); continue; }
        const [z, x, y] = key.split('/').map(Number);
        const up = cache.get([z - 1, Math.floor(x / 2), Math.floor(y / 2)].join('/'));
        if (up && 'tile' in up) draw(key, up.tile, true);
        e.promise.then((tile) => { if (view.has(key)) draw(key, tile); }, () => {});
      }
    } };
  }`);
  assert.deepEqual(await passing(create), [true, true, true, true, true, true]);
});

test('the screen never contradicts the log', () => {
  const offline = run(['tunnel', 'zoom']);
  assert.ok(offline.wrong.includes('blank'));
  assert.ok(!offline.log.some((e) => e.text.includes('stretched')));
  const back = run(['cache:on', 'tunnel', 'fling', 'back', 'signal', 'fling', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait']);
  assert.equal(count(back).failed, undefined);
  assert.deepEqual(names(run(['fling'])), []);
  assert.ok(run(['tunnel', 'scale:on', 'zoom', 'signal']).log.at(-1).text.includes('soft'));
});
