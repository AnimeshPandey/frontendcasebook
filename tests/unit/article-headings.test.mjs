import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { addHeadingIds, toc, readingMinutes } = require(path.join(ROOT, 'lib/article-headings.js'));

describe('article headings', () => {
  it('adds unique ids to h2/h3 and leaves other headings alone', () => {
    const html = addHeadingIds('<h2>Why <code>key</code> matters</h2><h3>Why key matters</h3><h4>Skip</h4><h2>A &amp; B</h2>');
    assert.match(html, /<h2 id="why-key-matters">/);
    assert.match(html, /<h3 id="why-key-matters-2">/);
    assert.match(html, /<h4>Skip<\/h4>/);
    assert.match(html, /<h2 id="a-b">/);
  });

  it('builds a table of contents from the ids', () => {
    assert.deepEqual(toc(addHeadingIds('<h2>One</h2><p>x</p><h3>Two <em>b</em></h3>')), [
      { level: 2, id: 'one', text: 'One' },
      { level: 3, id: 'two-b', text: 'Two b' },
    ]);
  });

  it('keeps clear of ids the page already has, and lists only one level on request', () => {
    const html = addHeadingIds('<section id="references"><h3>References</h3></section><h2>One</h2>');
    assert.match(html, /<h3 id="references-2">/);
    assert.deepEqual(toc(html, 2).map((h) => h.id), ['one']);
  });

  it('counts reading time at 200 words a minute, at least 1', () => {
    assert.equal(readingMinutes('<p>hi</p>'), 1);
    assert.equal(readingMinutes(`<p>${'word '.repeat(401)}</p>`), 3);
  });
});
