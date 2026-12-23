import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { traffic, replay, report } = await import('../../src/assets/js/demos/counted-in-requests-limited-in-tokens.js');
const row = (size, policy) => {
  const r = replay(traffic(size), policy);
  return [r.othersRefused, r.others, r.busyRefused, r.busy, r.byGateway, r.provider429];
};

test('with 80,000-token requests, 60 a minute refuses the same 286 as no limit', () => {
  assert.deepEqual(row(80000, 'none'), [286, 4679, 419, 621, 0, 705]);
  assert.deepEqual(row(80000, 'rpm'), [286, 4679, 419, 621, 301, 404]);
});

test('a token bucket per tenant refuses none of the others, and 532 of the busy tenant', () => {
  const r = replay(traffic(80000), 'tenant');
  assert.deepEqual(row(80000, 'tenant'), [0, 4679, 532, 621, 532, 0]);
  assert.deepEqual(r.first, { t: 180, retryAfter: 20 });
});

test('the 286 fall in minutes 3 to 5, out of 1,399 requests sent then', () => {
  const m = replay(traffic(80000), 'rpm').minutes;
  assert.deepEqual(m.map((x) => x.refused), [0, 0, 0, 75, 112, 99, 0, 0, 0, 0]);
  assert.equal(m[3].others + m[4].others + m[5].others, 1399);
});

test('with 8,000-token requests the request limit holds; the buckets refuse 451 the provider had room for', () => {
  assert.deepEqual(row(8000, 'rpm').slice(0, 3), [0, 4679, 301]);
  assert.deepEqual(row(8000, 'tenant').slice(0, 3), [0, 4679, 451]);
  assert.equal(row(8000, 'none')[2], 0);
  assert.match(report(80000, false).out, /286 of the other tenants' 4,679/);
});
