import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { caseyAside } = require('../../lib/casey-aside.js');
const md = require('markdown-it')();

it('renders one HTML line, keeping blank lines inside code', () => {
  const html = caseyAside(md, 'Use **ids**.\n\n```js\na();\n\nb();\n```', 'gotcha');
  assert.ok(!html.trimEnd().includes('\n'));
  assert.match(html, /a\(\);&#10;&#10;b\(\);/);
  assert.match(html, /reactions\/oops\.png/);
  assert.match(html, /<strong>ids<\/strong>/);
});

it('rejects an unknown kind', () => {
  assert.throws(() => caseyAside(md, 'x', 'hint'), /tldr, tip, gotcha or staff/);
  assert.match(caseyAside(md, 'x', 'tldr'), /casey-aside--tldr.*In short/);
});

it('leaves the Markdown after it as Markdown, with trimBlocks on', () => {
  const afterTag = `${caseyAside(md, 'x', 'tip')}\n## Next`;
  assert.match(md.set({ html: true }).render(afterTag), /<h2>Next<\/h2>/);
});
