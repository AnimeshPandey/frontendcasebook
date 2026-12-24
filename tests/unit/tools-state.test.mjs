import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classify, EXAMPLE, KINDS, markdown } from '../../src/assets/js/tools/state.mjs';

const require = createRequire(import.meta.url);
const chapters = require('../../src/_data/fdm/chapters.json');
const ch42 = (Array.isArray(chapters) ? chapters : Object.values(chapters)).find((c) => c.num === '42');

test('the todo example sorts exactly as chapter 42 table one does', () => {
  const book = ch42.tables.find((t) => t.title === 'Where each piece of state belongs').rows;
  assert.deepEqual(EXAMPLE.map(([n, t]) => [n, classify(t).kind]), book.map((r) => [r[0], r[1]]));
  for (const r of book) assert.ok(r[2].startsWith(KINDS[r[1]].owner), r[2]);
});

test('traits are checked in the book order, so derivable wins over everything', () => {
  assert.equal(classify({ derivable: true, fromServer: true, shareableInLink: true }).kind, 'derived');
  assert.equal(classify({ fromServer: true, shareableInLink: true }).kind, 'server cache');
  assert.equal(classify({ shareableInLink: true, unsavedUserInput: true }).kind, 'URL');
  assert.equal(classify({}).kind, 'local UI');
});

test('the other traits that also apply are kept, for the note under each answer', () => {
  assert.deepEqual(classify({ shareableInLink: true, usedAcrossRoutes: true }).also, ['usedAcrossRoutes']);
});

test('markdown escapes pipes in names', () => {
  assert.ok(markdown([['a | b', {}]]).includes('| a \\| b | local UI | the component that renders it |'));
});
