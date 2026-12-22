import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { explain, readResults, shape } from '../../src/assets/js/tools/axe.mjs';

const require = createRequire(import.meta.url);
const pages = require('../fixtures/tools/axe-two-pages.json');

test('one axe-core result or an array of them, one per page', () => {
  assert.equal(readResults(pages[1]).length, 1);
  const out = explain(pages);
  assert.equal(out.pages.length, 2);
  assert.equal(out.engine, 'axe-core 4.14.1');
  const total = pages.reduce((n, r) => n + r.violations.reduce((m, v) => m + v.nodes.length, 0), 0);
  assert.equal(out.violations.reduce((n, r) => n + r.count, 0), total);
});

test('rules merge across pages and sort by impact, then by how many elements fail', () => {
  const out = explain(pages);
  const order = ['critical', 'serious', 'moderate', 'minor'];
  const ranks = out.violations.map((r) => order.indexOf(r.impact));
  assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b));
  const alt = out.violations.find((r) => r.id === 'image-alt');
  assert.equal(alt.urls.length, 2);
  assert.equal(alt.count, 5);
});

test('elements with the same markup shape group as one component', () => {
  const links = explain(pages[1]).violations.find((r) => r.id === 'link-name');
  assert.equal(links.components.length, 1);
  assert.equal(links.components[0].shape, '<a href="…">');
  assert.equal(links.components[0].nodes.length, 3);
  assert.equal(shape('<input type="email" id="e" aria-label="">'), '<input type="email" id="…" aria-label="…">');
  assert.equal(shape('<div role="dialog" class="modal open">'), '<div role="dialog" class="modal open">');
});

test('needs-review items stay apart from violations', () => {
  const out = explain(pages);
  assert.deepEqual(out.review.map((r) => r.id).sort(), ['aria-hidden-focus', 'color-contrast']);
});

test('a Lighthouse report or another file is refused with a reason', () => {
  assert.throws(() => readResults({ audits: {}, categories: {} }), /Lighthouse report/);
  assert.throws(() => readResults({ foo: 1 }), /not an axe-core result/);
  assert.throws(() => readResults([]), /not an axe-core result/);
});
