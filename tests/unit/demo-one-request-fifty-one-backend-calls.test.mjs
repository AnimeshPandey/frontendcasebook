import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { openOrdersPage, restPlan, ORDER_SCREEN, CLOSED, createLoader } = await import('../../src/assets/js/demos/one-request-fifty-one-backend-calls.js');

test('before the BFF, one order took 7 requests over 3 round trips', () => {
  assert.deepEqual(restPlan(ORDER_SCREEN), { requests: 7, roundTrips: 3 });
});

test('50 orders: 51 backend calls one by one, 2 through the loader', async () => {
  const broken = await openOrdersPage({ orders: 50 });
  const fixed = await openOrdersPage({ orders: 50, batching: true });
  assert.deepEqual([broken.browserRequests, broken.calls.length, fixed.calls.length], [1, 51, 2]);
  assert.deepEqual(broken.asked, [8, 7, 7, 7, 7, 7, 7]);
  assert.deepEqual(fixed.calls[1].keys, [0, 1, 2, 3, 4, 5, 6]);
});

test('10 and 200 orders: 11 and 201 calls against 2', async () => {
  for (const [n, calls] of [[10, 11], [200, 201]]) {
    assert.equal((await openOrdersPage({ orders: n })).calls.length, calls);
    assert.equal((await openOrdersPage({ orders: n, batching: true })).calls.length, 2);
  }
});

test('a closed café: 7 of 50 rows lose it, all 50 if the batch throws', async () => {
  assert.equal((await openOrdersPage({ orders: 50, closed: CLOSED })).missing, 7);
  assert.equal((await openOrdersPage({ orders: 50, batching: true, closed: CLOSED })).missing, 7);
  assert.equal((await openOrdersPage({ orders: 50, batching: true, closed: CLOSED, batchThrows: true })).missing, 50);
});

test('a key asked for after a later tick lands in a batch of its own', async () => {
  const batches = [];
  const load = createLoader(async (ids) => { batches.push(ids); return ids; });
  await Promise.all([load(1), load(2), load(1), new Promise((r) => setTimeout(r, 0)).then(() => load(3))]);
  assert.deepEqual(batches, [[1, 2], [3]]);
});
