import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/every-reload-picked-a-new-checkout.js');
const pct = (rows) => rows.map((r) => r.actual.toFixed(2));

test('random per load: 616,122 of 999,000 re-checks change, views still split to plan', () => {
  const run = m.runExperiment(false);
  assert.deepEqual([run.changed, run.rechecks, run.mixed], [616122, 999000, 1000]);
  assert.deepEqual(pct(m.shares(run.views)), ['50.03', '25.04', '24.92']);
  assert.deepEqual(Object.values(run.people), [1000, 1000, 1000]);
});

test('hash of flag key and user id: 0 changes, 1,000 shoppers in the arms', () => {
  const run = m.runExperiment(true);
  assert.deepEqual([run.changed, run.rechecks, run.mixed], [0, 999000, 0]);
  assert.deepEqual(Object.values(run.people), [507, 242, 251]);
  assert.deepEqual(pct(m.shares(run.views)), ['50.70', '24.20', '25.10']);
  assert.deepEqual(pct(m.split()), ['49.96', '25.01', '25.04']);
});

test("Femke's first 10 loads: 7 of 9 reloads change and 3 checkouts when random, none when hashed", () => {
  const random = m.femkeLoads(false, 10);
  assert.equal(random.slice(1).filter((v) => v !== random[0]).length, 7);
  assert.equal(new Set(random).size, 3);
  assert.deepEqual(new Set(m.femkeLoads(true, 10)), new Set(['new-checkout']));
});

test('buckets 0-4,999, 5,000-7,499 and 7,500-9,999 map to the arms; the flag key moves Femke', () => {
  const byBucket = new Map(Array.from({ length: 100000 }, (_, i) => [m.bucket(m.FLAG, `user-${i}`), `user-${i}`]));
  const arms = [0, 4999, 5000, 7499, 7500, 9999].map((b) => m.variant(m.FLAG, byBucket.get(b)));
  assert.deepEqual(arms, ['control', 'control', 'new-checkout', 'new-checkout', 'new-checkout-v2', 'new-checkout-v2']);
  assert.deepEqual([m.bucket(m.FLAG, m.FEMKE), m.bucket('search-test', m.FEMKE)], [6839, 2007]);
});
