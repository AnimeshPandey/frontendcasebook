import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { hour, limit, KEYS, NORMAL, STUCK, SCRAPER } = await import('../../src/assets/js/demos/a-copied-user-agent-used-up-the-quota.js');
const hits = hour();
const row = (key) => {
  const r = limit(hits, key);
  return [r.refused, r.served.stuck, r.served.scraper, r.firstRefused, r.noneFrom];
};

test('the hour holds 6,000 shoppers, 4,000 stuck and 20,000 scraper requests', () => {
  const count = (who) => hits.filter((h) => h.who === who).length;
  assert.deepEqual([count('shopper'), count('stuck'), count('scraper')], [NORMAL, STUCK, SCRAPER]);
  assert.equal(new Set(hits.filter((h) => h.who === 'shopper').map((h) => h.ip)).size, 8);
});

test('per IP: 4,553 refused, every scraper request served, none through from 14:16', () => {
  assert.deepEqual(row('ip'), [4553, 953, 20000, 13, 16]);
});

test("per User-Agent: the scraper takes 5,341 of the quota and 4,406 are refused from 14:16", () => {
  assert.deepEqual(row('ua'), [4406, 1065, 5341, 16, 16]);
});

test('per verified agent: no scraper request, but the stuck task takes 3,166 and 1,166 are refused', () => {
  assert.deepEqual(row('agent'), [1166, 3166, 0, 47, 48]);
});

test('plus 500 per shopper: the stuck task is held to 500 and no shopper is refused', () => {
  assert.deepEqual(row('shopper'), [0, 500, 0, -1, -1]);
  assert.equal(Object.keys(KEYS).length, 4);
});
