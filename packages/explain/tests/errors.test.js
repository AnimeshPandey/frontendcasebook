import { test } from 'node:test';
import assert from 'node:assert/strict';
import { explainText, identify } from '../index.js';

const LOG = [
  "TypeError: can't access property \"map\", items is undefined",
  "TypeError: can't access property \"map\", items is undefined",
  'TypeError: undefined is not an object (evaluating \'items.map\')',
  "Uncaught TypeError: Cannot read properties of undefined (reading 'map')",
  'Error: something only this app says',
].join('\n');

test('one error in three engine wordings links the same case and names each engine', () => {
  const r = explainText(LOG, { kind: 'logs' });
  const hits = r.findings.filter((f) => f.case === 'https://frontendcasebook.com/paste-error-without-learning/');
  assert.deepEqual(hits.map((f) => f.engine).sort(), ['Chromium', 'Firefox', 'Safari']);
  for (const f of hits) {
    assert.ok(f.also.length >= 2, 'lists the other engines\' wording');
    assert.ok(f.also.every((a) => a.browser !== f.engine));
  }
  assert.ok(r.findings.some((f) => f.case === null && /only this app says/.test(f.title)));
});

test('identify maps one message to its case, engine and source', () => {
  const r = identify("Uncaught (in promise) TypeError: error loading dynamically imported module: https://x.test/a.js");
  assert.equal(r.slug, 'deploy-skew-chunk-404');
  assert.equal(r.engine, 'Firefox');
  assert.match(r.source, /SpiderMonkey|Firefox|firefox/);
  assert.equal(identify('nothing to see'), null);
});
