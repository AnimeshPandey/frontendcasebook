import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { SHAPES, resolveEntry, runApp, headline } = await import('../../src/assets/js/demos/one-version-installed-two-copies-running.js');

test('conditions resolve in object order, as the book model does', () => {
  assert.equal(resolveEntry(SHAPES.dual.exports, 'import'), './index.mjs');
  assert.equal(resolveEntry(SHAPES.dual.exports, 'require'), './index.cjs');
  assert.equal(resolveEntry(SHAPES.esm.exports, 'require'), './index.mjs');
  assert.throws(() => resolveEntry({ import: './a.mjs' }, 'require'));
});

test('dual build: 2 files, 2 copies, the calendar reads light and instanceof fails', () => {
  const r = runApp('dual');
  assert.deepEqual([r.files, r.copies, r.app, r.calendar, r.isTheme], [2, 2, 'dark', 'light', false]);
  assert.match(headline(r).text, /^2 copies of @acme\/theme ran/);
  assert.match(r.log.at(-1), /throws "theme must be a Theme"/);
});

test('ESM wrapper: 2 files, 1 copy, the calendar reads dark', () => {
  const r = runApp('wrapper');
  assert.deepEqual([r.files, r.copies, r.app, r.calendar, r.isTheme], [2, 1, 'dark', 'dark', true]);
  assert.match(r.log.join(' '), /already loaded, so the calendar gets copy 1/);
});

test('ESM only through require(esm): 1 file, 1 copy, the calendar reads dark', () => {
  const r = runApp('esm');
  assert.deepEqual([r.files, r.copies, r.app, r.calendar, r.isTheme], [1, 1, 'dark', 'dark', true]);
  assert.equal(headline(r).tone, 'ok');
});
