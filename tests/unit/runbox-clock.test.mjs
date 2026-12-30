import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeClock } from '../../packages/runbox/worker.js';
import { clockStartFor } from '../../packages/runbox/index.js';

const START = Date.UTC(2026, 0, 1);

// A pretend global object, so the real clock of the test run is left alone.
function world(t) {
  const scope = { Date, MessageChannel, performance: {} };
  const clock = fakeClock(scope, START);
  t.after(() => clock.stop());
  return { scope, clock, sleep: (ms) => new Promise((done) => scope.setTimeout(done, ms)) };
}

test('an hour of waiting takes no time and leaves the clock an hour later', async (t) => {
  const { scope, sleep } = world(t);
  const began = Date.now();
  await sleep(3_600_000);
  assert.ok(Date.now() - began < 1000);
  assert.equal(scope.Date.now(), START + 3_600_000);
  assert.equal(new scope.Date().toISOString(), '2026-01-01T01:00:00.000Z');
  assert.equal(scope.performance.now(), 3_600_000);
});

test('timers run in order of time, then of asking, with promises settled between them', async (t) => {
  const { scope, sleep } = world(t);
  const seen = [];
  scope.setTimeout(() => seen.push('later'), 20);
  scope.setTimeout(() => {
    seen.push('first');
    Promise.resolve().then(() => seen.push('its promise'));
  }, 10);
  scope.setTimeout((word) => seen.push(word), 10, 'second');
  await sleep(30);
  assert.deepEqual(seen, ['first', 'its promise', 'second', 'later']);
});

test('an interval repeats until cleared and a cleared timeout never runs', async (t) => {
  const { scope, sleep } = world(t);
  const at = [];
  const id = scope.setInterval(() => {
    at.push(scope.Date.now() - START);
    if (at.length === 3) scope.clearInterval(id);
  }, 100);
  scope.clearTimeout(scope.setTimeout(() => at.push('cancelled'), 50));
  await sleep(1000);
  assert.deepEqual(at, [100, 200, 300]);
});

test('dates made from a value are the ordinary ones, and reset goes back to the start', async (t) => {
  const { scope, clock, sleep } = world(t);
  assert.equal(new scope.Date(0).toISOString(), '1970-01-01T00:00:00.000Z');
  assert.equal(scope.Date.UTC(2026, 0, 1), START);
  assert.ok(new scope.Date() instanceof Date);
  await sleep(5);
  scope.setTimeout(() => assert.fail('left over from before the reset'), 1);
  clock.reset();
  assert.equal(scope.Date.now(), START);
  await sleep(10);
});

test('the start may be a date or a string, and nonsense is refused', () => {
  assert.equal(clockStartFor(false), undefined);
  assert.equal(clockStartFor(true), START);
  assert.equal(clockStartFor('2026-03-29T00:59:00Z'), Date.UTC(2026, 2, 29, 0, 59));
  assert.throws(() => clockStartFor('soon'), TypeError);
});
