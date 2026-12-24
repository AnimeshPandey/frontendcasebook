import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { toMarkdown, check, fileName, fromMatrix, BLANK } from '../../src/assets/js/tools/adr.mjs';
import { fromBook } from '../../src/assets/js/tools/matrix.mjs';

const require = createRequire(import.meta.url);
const docs = require('../../src/_data/fdm/docs.json');
const template = docs.kit.templates.find((t) => t.slug === 'adr-template').md;
const chapters = require('../../src/_data/fdm/chapters.json');
const ch84 = (Array.isArray(chapters) ? chapters : Object.values(chapters)).find((c) => c.num === '84');

const FULL = {
  ...BLANK,
  num: '7', title: 'Islands for product pages', status: 'accepted', date: '2026-12-24', deciders: 'web team', consulted: 'SEO',
  context: 'Product pages hydrate 327 KB; LCP p75 is 3.4 s.',
  options: [
    { name: 'Keep current SPA', cost: 'none', effect: '445 ms', risk: 'low', reversibility: 'two-way' },
    { name: 'Islands', cost: 'medium', effect: '109 ms', risk: 'medium', reversibility: 'per route' },
  ],
  decision: 'Islands, for the main-thread time. We trade simpler cross-island state.',
  easier: 'Faster taps on product pages.', harder: 'Shared state across islands.', next: 'Split the gallery (catalog team).',
  fitness: 'Route JavaScript budget checked on every pull request.', revisit: 'If interactive parts pass half the page.',
};

test('the output has every heading of the book template, in its order', () => {
  const heads = (md) => md.split('\n').filter((l) => /^#{1,2} /.test(l)).map((l) => l.replace(/^# ADR .*/, '# ADR'));
  assert.deepEqual(heads(toMarkdown(FULL)), heads(template));
  assert.ok(toMarkdown(FULL).startsWith('# ADR 0007: Islands for product pages\n\n- **Status:** accepted\n- **Date:** 2026-12-24'));
});

test('the options table keeps the template columns and escapes pipes', () => {
  const md = toMarkdown({ ...FULL, options: [...FULL.options, { name: 'A | B', cost: '', effect: '', risk: '', reversibility: '' }] });
  assert.ok(md.includes('| Option | Cost to adopt | Effect on the key metric | Risk | Reversibility |'));
  assert.ok(md.includes('| A \\| B |  |  |  |  |'));
});

test('a complete record passes the checks', () => {
  assert.deepEqual(check(FULL), []);
});

test('empty sections, a context with no numbers, one option and no way back are flagged', () => {
  const ids = check({ ...BLANK, title: 'x', context: 'Pages feel slow.', options: [{ name: 'Islands', cost: '', effect: '', risk: '', reversibility: '' }] }).map((w) => w.id);
  assert.deepEqual(ids, ['context-numbers', 'two-options', 'keep-current', 'decision', 'fitness', 'revisit']);
});

test('superseded needs the number of the record that replaces it', () => {
  assert.deepEqual(check({ ...FULL, status: 'superseded', supersededBy: '' }).map((w) => w.id), ['superseded']);
  assert.ok(toMarkdown({ ...FULL, status: 'superseded', supersededBy: '12' }).includes('- **Status:** superseded by ADR 0012'));
});

test('file name is the number and a slug, as the book kit names them', () => {
  assert.equal(fileName(FULL), '0007-islands-for-product-pages.md');
  assert.equal(fileName({ ...BLANK }), 'adr.md');
  assert.ok(docs.kit.adrs.every((a) => /^\d{4}-[a-z0-9-]+$/.test(a.slug)));
});

test('a matrix from the rendering picker becomes options, ranked, with its table kept', () => {
  const f = fromMatrix(fromBook(ch84.tables[0]));
  assert.deepEqual(f.options.map((o) => [o.name, o.effect]), [['static pages + islands', 'weighted score 3.80'], ['SSR with hydration', 'weighted score 3.70'], ['client-side SPA', 'weighted score 3.65'], ['server components', 'weighted score 3.50']]);
  assert.equal(f.title, 'static pages + islands');
  assert.ok(f.matrix.startsWith('| Option | performance (0.3)'));
  assert.ok(toMarkdown({ ...BLANK, ...f }).includes('Weighted matrix:\n\n| Option | performance (0.3)'));
});
