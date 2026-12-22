import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const { caseFile } = createRequire(import.meta.url)('../../lib/case-source.js');

const dir = new URL('../../src/cases/', import.meta.url);

test('no Nunjucks comment swallows case markup', () => {
  for (const d of readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const file = caseFile(d.name);
    if (!file) continue;
    for (const [c] of readFileSync(file, 'utf8').matchAll(/\{#[\s\S]*?#\}/g)) {
      assert.ok(!/<\/?[a-z]/i.test(c), `${d.name}: "{#" in prose opens a comment over markup; write { as &#123;`);
    }
  }
});
