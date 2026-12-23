import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/post-quantum-at-the-cdn-classical-behind-it.js');
const qs = m.arrivals();

test('2,000 arrival dates, the earliest in year 8.0 and half by year 16.3', () => {
  assert.equal(qs.length, 2000);
  assert.deepEqual([Math.min(...qs).toFixed(1), m.median(qs).toFixed(1)], ['8.0', '16.3']);
});

test('the four plans expose the book numbers for tokens, orders, messages and health records', () => {
  assert.deepEqual(m.PLANS.map((p) => m.harvest(qs, p)), [
    [0, 7097, 123460, 35012],
    [0, 7097, 61801, 14231],
    [0, 0, 3878, 1706],
    [0, 0, 0, 0],
  ]);
});

test('with hybrid at the CDN only, every exposed message crossed the origin hop', () => {
  const edgeOnly = { ...m.PLANS[1], origin: 0 };
  assert.equal(m.harvest(qs, edgeOnly)[2], 0);
});

test('hybrid key agreement adds 2.3 kB and 6.4 ms, 15.9 ms at p95; ML-DSA chains 11.3 kB and 30.4 ms', () => {
  assert.deepEqual(m.hybridCost(), { kb: 2.3, meanMs: 6.4, p95Ms: 15.9 });
  const pick = (t) => m.handshakes(m.mulberry32(1401), 100_000, t);
  assert.deepEqual([pick(m.TLS[2]).kb, pick(m.TLS[2]).meanMs, pick(m.TLS[3]).kb, pick(m.TLS[3]).meanMs], [11.3, 30.4, 5.4, 14.8]);
});

test('ML-DSA-44 and ML-DSA-65 tokens are 3,671 and 4,856 bytes, the second in 2 cookies; an opaque ID is 43', () => {
  assert.deepEqual(m.TOKENS.map(m.tokenBytes), [524, 3671, 4856, 43, 481]);
  assert.deepEqual(m.TOKENS.map((t) => m.tokens(m.mulberry32(1402), 10, t).cookies), [1, 1, 2, 1, 1]);
});
