import { it } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'module';

const { demoFirst } = createRequire(import.meta.url)('../../lib/demo-first.js');

const html = `<section class="case-chapter" data-chapter="hook"><h2 id="a">Hook</h2><p>one</p></section>
<section class="case-chapter" data-chapter="demo">
  <h2 id="b">Try it</h2>
  <div class="tone-junior"><p>Press $& it</p></div>
  <section class="case-demo" data-demo-slug="x"><div><section>inner</section></div></section>
</section>
<section class="case-chapter" data-chapter="fix"><h2 id="c">Fix</h2></section>`;

it('pulls the demo chapter apart and keeps everything else in order', () => {
  const p = demoFirst(html);
  assert.equal(p.open, '<section class="case-chapter" data-chapter="demo">');
  assert.equal(p.h2, '<h2 id="b">Try it</h2>');
  assert.equal(p.demo, '<section class="case-demo" data-demo-slug="x"><div><section>inner</section></div></section>');
  assert.equal(p.notes, '<div class="tone-junior"><p>Press $& it</p></div>');
  assert.match(p.rest, /Hook[\s\S]*Fix/);
  assert.doesNotMatch(p.rest, /Try it|case-demo/);
});

it('returns null when a case has no demo chapter', () => {
  assert.equal(demoFirst('<section class="case-chapter" data-chapter="hook"></section>'), null);
});
