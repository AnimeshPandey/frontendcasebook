import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const faults = read('../../lib/review-faults.json');
const manifest = read('../../src/_data/manifest.json');
const checked = new Set(read('../../src/_data/checks.json').map((c) => c.slug));
const live = new Set(manifest.cases.filter((c) => c.status === 'live').map((c) => c.slug));

test('the reviewer lists 20 faults, each from a live, fact-checked case', () => {
  assert.equal(faults.length, 20);
  assert.equal(new Set(faults.map((f) => f.slug)).size, 20);
  for (const f of faults) {
    assert.ok(live.has(f.slug), `${f.slug} is not live`);
    assert.ok(checked.has(f.slug), `${f.slug} has no fact check`);
    assert.ok(f.spot.length < 220 && f.fix.length < 160, f.slug);
  }
});
