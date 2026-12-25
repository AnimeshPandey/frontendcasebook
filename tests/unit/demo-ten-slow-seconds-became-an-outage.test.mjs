import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/ten-slow-seconds-became-an-outage.js');

const row = (k) => {
  const r = m.run(k);
  return [r.callsPerSecondAfter.toFixed(1), r.downAfterS, (100 * r.success).toFixed(1), (100 * r.wasted).toFixed(1)];
};

test("the book's table [3/3]: calls/s after 40 s, seconds to recover, success %, dead-call %", () => {
  assert.deepEqual(row('none'), ['50.0', 12, '82.5', '17.5']);
  assert.deepEqual(row('retries'), ['200.0', null, '25.5', '79.0']);
  assert.deepEqual(row('backoff'), ['200.0', null, '25.5', '79.0']);
  assert.deepEqual(row('budget'), ['51.3', 19, '76.5', '25.4']);
  assert.deepEqual(row('breaker'), ['46.8', 6, '88.4', '2.9']);
});

test('3 retries: 0 of the 4,000 requests after the slowdown get a price, 1,532 of 6,000 in all', () => {
  const t = m.tally(m.run('retries'));
  assert.deepEqual([t.afterGotPrice, t.afterRequests, t.gotPrice, t.requests, t.secondsLeft], [0, 4000, 1532, 6000, 80]);
  assert.deepEqual(m.windows(m.run('retries')).slice(3, 5).map((w) => w.sent), [1604, 2000]);
});

test('budget and breaker: 5,304 got a price, 560 refused at once, 240 of 240 calls answered in 40-50 s', () => {
  const r = m.run('breaker');
  assert.equal(m.tally(r).gotPrice, 5304);
  assert.equal(m.tally(r).refused, 560);
  assert.deepEqual(m.windows(r)[4], { from: 40, answered: 240, sent: 240 });
  assert.equal(m.tally(m.run('budget')).gotPrice, 4589);
});

test('summaries quote the live numbers', () => {
  assert.match(m.summary('backoff').html, /numbers are the same/);
  assert.match(m.summary('budget').html, /Slower than no retries at all, which recovered in 12 s/);
});
