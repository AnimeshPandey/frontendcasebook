import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const dir = new URL('../../src/cases/', import.meta.url);

test('no Nunjucks comment swallows case markup', () => {
  for (const d of readdirSync(dir, { withFileTypes: true }).filter((x) => x.isDirectory())) {
    const file = new URL(`${d.name}/index.njk`, dir);
    if (!existsSync(file)) continue;
    for (const [c] of readFileSync(file, 'utf8').matchAll(/\{#[\s\S]*?#\}/g)) {
      assert.ok(!/<\/?[a-z]/i.test(c), `${d.name}: "{#" in prose opens a comment over markup; write { as &#123;`);
    }
  }
});
