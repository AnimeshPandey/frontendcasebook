import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../../src/_data/manifest.json', import.meta.url), 'utf8'));
const dir = new URL('../../src/cases/', import.meta.url);
const source = (slug) => ['index.njk', 'case.md'].map((f) => new URL(`${slug}/${f}`, dir)).find(existsSync);

test('every reading level has its own text in each tone chapter of a live case', () => {
  const missing = [];
  for (const { slug } of manifest.cases.filter((c) => c.status === 'live')) {
    const file = source(slug);
    if (!file) continue;
    const parts = readFileSync(file, 'utf8').split(/data-chapter="|\{% chapter "/).slice(1);
    for (const part of parts) {
      const id = part.slice(0, part.indexOf('"'));
      if (!/^(hook|concept|story(-\d)?|fe-depth)$/.test(id)) continue;
      for (const tone of ['junior', 'mid', 'staff']) {
        if (!part.includes(`tone-${tone}`) && !part.includes(`{% tone "${tone}"`)) missing.push(`${slug} ${id} ${tone}`);
      }
    }
  }
  assert.deepEqual(missing, []);
});
