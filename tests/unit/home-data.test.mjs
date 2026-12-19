import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => JSON.parse(readFileSync(new URL(`../../src/_data/${f}`, import.meta.url), 'utf8'));
const cases = new Map(read('manifest.json').cases.map((c) => [c.slug, c]));

test('symptoms belong to real cases, and exact messages name their source', () => {
  for (const [slug, list] of Object.entries(read('symptoms.json'))) {
    assert.ok(cases.has(slug), `${slug} is not a case`);
    assert.ok(list.length >= 1 && list.length <= 4, `${slug}: 1 to 4 symptoms`);
    for (const s of list) {
      assert.ok(s.text && s.text.length <= 120, `${slug}: text present, 120 characters at most`);
      if ('source' in s) assert.ok(s.source.length > 10, `${slug}: an exact message says where it comes from`);
    }
  }
});

test('every check points at a live case, once, newest first', () => {
  const checks = read('checks.json');
  assert.equal(new Set(checks.map((c) => c.slug)).size, checks.length, 'one entry per case');
  let last = '9999';
  for (const c of checks) {
    assert.equal(cases.get(c.slug)?.status, 'live', `${c.slug} is not live`);
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(c.date <= last, 'sorted newest first');
    last = c.date;
  }
});
