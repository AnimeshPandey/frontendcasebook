import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { checks, load } from '../../src/assets/js/studies/art-checks.mjs';
import { run, summary, alts } from '../../src/assets/js/studies/art-sim.mjs';

const code = (name) => fs.readFileSync(`src/_includes/study-code/art-${name}.js`, 'utf8');
const all = ['private', 'size', 'keep', 'spare', 'name'];
const without = (fix, actions) => summary(run([...all.filter((f) => f !== fix).map((f) => `${f}:on`), ...actions]));
const passing = async (create) => {
  const out = [];
  for (const c of checks) out.push(await c.passes(create));
  return out;
};

test('each fix alone stops the failure its break causes', () => {
  for (const [fix, actions, failure] of [
    ['private', ['open', 'load'], 'shared'],
    ['size', ['open', 'load'], 'shift'],
    ['keep', ['open', 'load', 'better'], 'swap'],
    ['spare', ['down', 'open', 'load'], 'blank'],
    ['name', ['open', 'load', 'read'], 'alt'],
  ]) {
    assert.deepEqual(without(fix, actions).wrong, [failure], fix);
    assert.deepEqual(without(null, actions).wrong, [], `${fix} on`);
  }
});

test('the app boxes are chosen before opening, and a restart keeps them', () => {
  assert.equal(run(['open', 'private:on']).private, false);
  assert.equal(run(['private:on', 'open', 'restart']).private, true);
  assert.equal(run(['private:on', 'open', 'restart']).open, false);
  assert.equal(run(['private:on', 'open', 'better']).newer, false);
  assert.deepEqual(alts(run(['name:on'])), ['The Long Tide', 'Half a Map']);
});

test('a saved pick shows on the next visit, and a reset forgets it', () => {
  const first = ['private:on', 'size:on', 'keep:on', 'open', 'load', 'better', 'restart', 'open'];
  assert.equal(run(first).picks, 'newer');
  assert.equal(run([...first, 'load', 'better']).picks, 'newer');
  assert.equal(run([...first, 'reset', 'private:on', 'open']).picks, 'noor');
});

test('files any cache may keep need no public directive', async () => {
  const create = load(code('fixed').replace("'public, max-age=31536000, immutable'", "'max-age=31536000, immutable'"));
  assert.ok((await passing(create)).every(Boolean));
});

test('the predict cards show what the model does', () => {
  const { art } = JSON.parse(fs.readFileSync('src/_data/studyCards.json', 'utf8'));
  assert.equal(art.length, 6);
  for (const c of art) assert.deepEqual(summary(run(c.do)), c.shows, c.ask);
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
    'no height': edit('        height: 300,\n', ''),
    'square room': edit('height: 300', 'height: 200'),
    'generic label': edit('alt: film.name', "alt: 'Poster'"),
    'no stock': edit("|| film.stock || '/art/default.jpg'", "|| '/art/default.jpg'"),
    'no default': edit(" || '/art/default.jpg'", ''),
    'redraws on each pick': edit('if (!drawn) draw();', 'draw();'),
    'never draws a failed pick': edit('if (!drawn) draw();', 'if (!drawn && picks) draw();'),
    'forgets newer picks': edit('newest = { ...newest, ...picks };', 'if (!drawn) newest = { ...newest, ...picks };'),
    'replaces instead of merging': edit('newest = { ...newest, ...picks };', 'newest = picks || {};'),
    'public list': edit("'private, no-cache'", "'public, max-age=60'"),
    'private with a shared age': edit("'private, no-cache'", "'private, s-maxage=60'"),
    'private files': edit("'public, max-age=31536000, immutable'", "'private, max-age=31536000, immutable'"),
    'short lived files': edit('max-age=31536000', 'max-age=60'),
    'files that cannot be stored': edit("'public, max-age=31536000, immutable'", "'public, no-store, max-age=31536000, immutable'"),
    'files checked every time': edit("'public, max-age=31536000, immutable'", "'public, no-cache, max-age=31536000, immutable'"),
    'list kept for a year': edit("'private, no-cache'", "'private, max-age=31536000'"),
  })) assert.ok((await passing(create)).includes(false), name);
});
