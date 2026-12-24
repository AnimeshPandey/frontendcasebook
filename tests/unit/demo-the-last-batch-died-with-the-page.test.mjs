import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-last-batch-died-with-the-page.js');
const row = (opts) => {
  const r = m.endVisits(opts);
  return [r.arrived, r.cancelled, r.unsent, r.eventsLost, r.events];
};

test("the book's model: a plain fetch loses 8,801 of 10,000 last batches, keepalive 0", () => {
  assert.equal(m.deliverOnPagehide(m.mulberry32(7), 10000, 'fetch').lost, 8801);
  assert.equal(m.deliverOnPagehide(m.mulberry32(7), 10000, 'keepalive').lost, 0);
  assert.equal(m.pct(8801, 10000), '88.0%');
});

test('a visit sends four batches, and the last holds the end of the article', () => {
  const b = m.batches();
  assert.deepEqual(b.map((x) => x.sentAt), [10, 20, 30, 36]);
  assert.deepEqual(b.at(-1).events, ['scroll 100%', 'read_to_end', 'time_on_page']);
});

test('broken, link away: 8,801 cancelled, 1,199 arrive, 26,403 of 70,000 events lost', () => {
  assert.deepEqual(row({ fixed: false, phone: false }), [1199, 8801, 0, 26403, 70000]);
  const r = m.endVisits({ fixed: false, phone: false });
  assert.deepEqual([r.each[0].needMs, r.each[0].teardownMs], [23, 6]);
  assert.equal(r.each.findIndex((v) => v.fate === 'arrived') + 1, 15);
});

test('broken, phone closed from the app switcher: unload never runs, all 10,000 unsent', () => {
  assert.deepEqual(row({ fixed: false, phone: true }), [0, 0, 10000, 30000, 70000]);
});

test('fixed: a beacon on hidden loses none, on a link or on a phone', () => {
  assert.deepEqual(row({ fixed: true, phone: false }), [10000, 0, 0, 0, 70000]);
  assert.deepEqual(row({ fixed: true, phone: true }), [10000, 0, 0, 0, 70000]);
});
