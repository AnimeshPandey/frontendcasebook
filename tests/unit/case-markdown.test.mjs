import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { caseMarkdown } = require(path.join(ROOT, 'lib/case-markdown.js'));

const SOURCE = `---
title: x
---
{# comment #}
<section class="case-chapter">
  <h2>Why &#x2014; it &amp; works</h2>
  <div class="tone-junior">
    <p>
      Junior text with <code>key</code> and
      <a href="https://example.com">a link</a>.
    </p>
    <ul><li>one</li><li><strong>two</strong></li></ul>
  </div>
  <div class="tone-staff"><p>Staff only <div>nested</div> text.</p></div>
  <pre><code>const a = 1;
if (a &lt; 2) go();</code></pre>
  <button>Run</button>{{ demo }}{% include "x.njk" %}
</section>`;

describe('caseMarkdown', () => {
  it('keeps the chosen tone as Markdown and drops the rest', () => {
    const md = caseMarkdown(SOURCE, 'junior');
    assert.match(md, /^## Why — it & works$/m);
    assert.match(md, /^Junior text with `key` and \[a link\]\(https:\/\/example\.com\)\.$/m);
    assert.match(md, /^- one\n- \*\*two\*\*$/m);
    assert.match(md, /```\nconst a = 1;\nif \(a < 2\) go\(\);\n```/);
    assert.doesNotMatch(md, /Staff only|nested|Run|demo|include|comment|title: x/);
  });

  it('switches tone', () => {
    const md = caseMarkdown(SOURCE, 'staff');
    assert.match(md, /Staff only/);
    assert.doesNotMatch(md, /Junior text/);
  });

  it('leaves unknown or invalid entities as they are', () => {
    assert.match(caseMarkdown('<p>&bogus; &#xFFFFFFF;</p>'), /&bogus; &#xFFFFFFF;/);
  });
});
