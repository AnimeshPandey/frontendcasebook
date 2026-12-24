import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import matter from 'gray-matter';

const manifest = JSON.parse(readFileSync(new URL('../../src/_data/manifest.json', import.meta.url), 'utf8'));

// Its page first builds on publish day, under the 160-character page check.
test('every scheduled case has a description of 50 to 160 characters', () => {
  for (const c of manifest.cases.filter((x) => x.status === 'scheduled')) {
    const { description = '' } = matter(readFileSync(new URL(`../../src/cases/${c.slug}/index.njk`, import.meta.url), 'utf8')).data;
    assert.ok(description.length >= 50 && description.length <= 160, `${c.slug}: description is ${description.length} characters`);
  }
});
