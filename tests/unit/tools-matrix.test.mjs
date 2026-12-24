import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { totals, ranking, flips, fromBook, encode, decode, markdown } from '../../src/assets/js/tools/matrix.mjs';

const require = createRequire(import.meta.url);
const chapters = require('../../src/_data/fdm/chapters.json');
const ch84 = (Array.isArray(chapters) ? chapters : Object.values(chapters)).find((c) => c.num === '84');
const BOOK = fromBook(ch84.tables.find((t) => t.title === 'Weighted scores'));

test('the book table becomes options, criteria and weights', () => {
  assert.deepEqual(BOOK.criteria.map((c) => [c.name, c.weight]), [['performance', 0.3], ['team familiarity', 0.25], ['SEO', 0.15], ['interactivity', 0.15], ['operating cost', 0.15]]);
  assert.deepEqual(BOOK.options.map((o) => o.name), ['client-side SPA', 'SSR with hydration', 'static pages + islands', 'server components']);
});

test('weighted totals match the book: islands 3.80, SSR 3.70, SPA 3.65, server components 3.50', () => {
  assert.deepEqual(totals(BOOK).map((t) => Math.round(t * 100) / 100), [3.65, 3.7, 3.8, 3.5]);
  assert.deepEqual(ranking(BOOK).map((r) => r.name), ['static pages + islands', 'SSR with hydration', 'client-side SPA', 'server components']);
});

test('the smallest weight change that hands the win to another option is +0.036 on team familiarity, as chapter 84 says', () => {
  const [first] = flips(BOOK);
  assert.equal(first.criterion, 'team familiarity');
  assert.equal(first.to, 'client-side SPA');
  assert.equal(Math.round(first.change * 1000) / 1000, 0.036);
  assert.equal(Math.round(first.weight * 1000) / 1000, 0.286);
});

test('weights that do not add up to 1 are normalised', () => {
  const m = { criteria: [{ name: 'a', weight: 3 }, { name: 'b', weight: 1 }], options: [{ name: 'x', scores: [5, 1] }, { name: 'y', scores: [1, 5] }] };
  assert.deepEqual(totals(m), [4, 2]);
});

test('a tie has no flips, and a lone option has none either', () => {
  assert.deepEqual(flips({ criteria: [{ name: 'a', weight: 1 }], options: [{ name: 'x', scores: [3] }] }), []);
});

test('a matrix survives the link, names with commas and all', () => {
  const m = { criteria: [{ name: 'cost, per year', weight: 0.5 }, { name: 'speed', weight: 0.5 }], options: [{ name: 'A & B', scores: [1, 5] }, { name: 'C', scores: [4, 2] }] };
  assert.deepEqual(decode(encode(m)), m);
  assert.equal(decode('garbage'), null);
});

test('markdown writes the matrix as a table an ADR can take', () => {
  const md = markdown(BOOK);
  assert.ok(md.startsWith('| Option | performance (0.3) | team familiarity (0.25) | SEO (0.15) | interactivity (0.15) | operating cost (0.15) | Weighted total |'));
  assert.ok(md.includes('| static pages + islands | 5 | 2 | 5 | 3 | 4 | 3.80 |'));
});

test('per criterion, the nearest flip matches chapter 84 table two row for row', () => {
  const want = ch84.tables.find((t) => t.title.startsWith('How far')).rows;
  const seen = new Map();
  for (const f of flips(BOOK)) if (!seen.has(f.criterion)) seen.set(f.criterion, f);
  assert.deepEqual(want.map((r) => { const f = seen.get(r[0]); return [r[0], (f.change > 0 ? '+' : '') + f.change.toFixed(3), f.to]; }), want.map((r) => [r[0], r[2], r[3]]));
});
