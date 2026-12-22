import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const c = createRequire(import.meta.url)('../../lib/components.js');
const CASES = path.join(import.meta.dirname, '../../src/cases');

test('every case demo shortcode expands to a demo shell for its own slug', () => {
  let n = 0;
  for (const slug of fs.readdirSync(CASES)) {
    const file = path.join(CASES, slug, 'index.njk');
    if (!fs.existsSync(file)) continue;
    const src = fs.readFileSync(file, 'utf8');
    if (!src.includes('{% demo ')) continue;
    const html = c.expand(src, slug);
    assert.doesNotMatch(html, /\{% (end)?demo/, slug);
    assert.match(html, new RegExp(`data-demo-slug="${slug}"`), slug);
    n++;
  }
  assert.ok(n > 250, `${n} demo shortcodes`);
});

test('the toggle demo renders both states and the viewport', () => {
  const html = c.demo('', { title: 'T', type: 'toggle', noscript: 'N', broken: 'Old', fixed: 'New', label: 'Showing: New', viewport: 'm-x' }, 's');
  assert.match(html, /data-demo-state="broken"[^>]*>\s*Old/);
  assert.match(html, /data-demo-state="fixed" aria-pressed="true">\s*New/);
  assert.match(html, /class="case-demo__viewport m-x" id="demo-viewport"/);
});

test('a demo without states keeps only its own body', () => {
  const html = c.demo('<pre class="case-demo__code"></pre>', { title: 'T', type: 'code', noscript: 'N' }, 's');
  assert.doesNotMatch(html, /case-demo__controls/);
  assert.match(html, /<pre class="case-demo__code">/);
});

test('page components carry their classes and no inline styles', () => {
  const html = [
    c.chapter(c.tone('x', 'mid'), 'concept', 'Title'),
    c.code('\nlet a = 1;\n'), c.code('x', 'compact'),
    c.compare(c.panel('<pre></pre>', 'A', 'note')),
    c.figure('<pre></pre>', 'cap'), c.strip('x', 'Label'), c.takeaways('<li>x</li>'),
    c.check({ kind: 'spot', q: 'Q', options: ['a', 'b'], correct: 1, why: 'W', hint: 'H' }),
    c.pin('Text', 'Source'),
  ].join('\n');
  assert.doesNotMatch(html, /style=/);
  for (const cls of ['case-chapter', 'tone-mid', 'case-code', 'case-code--compact', 'case-compare__panel', 'case-compare__note', 'case-ui-strip__label', 'case-takeaway', 'case-check__hint', 'case-pin__src']) assert.match(html, new RegExp(`class="[^"]*\\b${cls}\\b`), cls);
  assert.match(html, /<code>let a = 1;<\/code>/);
  assert.match(html, /<button class="case-check__opt" data-correct>b<\/button>/);
  assert.match(html, /<p class="case-check__kind">Spot<\/p>/);
});
