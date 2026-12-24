import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/caching-turned-on-the-bill-went-up.js');

const row = (k) => {
  const r = m.run(k);
  return [(100 * r.readShare).toFixed(1), r.dollarsPer1000.toFixed(0), (r.p50 / 1000).toFixed(2), (r.p95 / 1000).toFixed(2)];
};

test("the book's table [1/3]: % read from cache, $ per 1,000 conversations, median and p95 first token", () => {
  assert.deepEqual(row('off'), ['0.0', '830', '1.90', '3.66']);
  assert.deepEqual(row('clock'), ['0.0', '1038', '1.90', '3.66']);
  assert.deepEqual(row('shuffle'), ['52.9', '533', '0.83', '3.10']);
  assert.deepEqual(row('stable'), ['75.4', '318', '0.54', '2.29']);
  assert.deepEqual(row('hour'), ['88.5', '265', '0.50', '0.99']);
});

test('misses by cause, of 23,850 requests', () => {
  assert.equal(m.run('off').requests, 23850);
  assert.deepEqual(m.run('clock').misses, { first: 2000, tools: 0, system: 21850, expired: 0 });
  assert.deepEqual(m.run('shuffle').misses, { first: 2000, tools: 6572, system: 0, expired: 2256 });
  assert.equal(m.run('stable').misses.expired, 3253);
  assert.equal(m.run('hour').misses.expired, 0);
});

test('the sample conversation: an 11-minute gap before turn 4, new tool order on turn 5', () => {
  const why = (k) => m.run(k).turns.map((t) => t.why).join(' ');
  assert.equal(m.run('stable').turns[3].gap, 677);
  assert.equal(why('clock'), 'first system system system system');
  assert.equal(why('shuffle'), 'first hit hit expired tools');
  assert.equal(why('stable'), 'first hit hit expired hit');
  assert.equal(why('hour'), 'first hit hit hit hit');
});

test('summaries quote the live numbers', () => {
  assert.match(m.summary('clock').html, /\$1038 per 1,000 conversations\..*\$830 per 1,000, so this is \$208 more/);
  assert.match(m.summary('stable').html, /\$318 per 1,000.*\$512 less/);
});
