import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/cached-for-one-origin-served-to-another.js');
const run = (opts) => m.replay(opts);
const counts = (r) => [r.hits, r.blocked, r.misses];

test("the book's model: 4,178 of 9,833 hits blocked without Vary, 0 of 9,673 with it", () => {
  assert.deepEqual(m.sharedCache(m.mulberry32(7200), 10000, 60, false), { hits: 9833, blocked: 4178 });
  assert.deepEqual(m.sharedCache(m.mulberry32(7200), 10000, 60, true), { hits: 9673, blocked: 0 });
  assert.deepEqual(counts(run({ vary: false })), [9833, 4178, 167]);
  assert.deepEqual(counts(run({ vary: true })), [9673, 0, 327]);
});

test('without Vary: 116 of 167 copies name the app; admin fails 2,032 of 2,946, app 2,146 of 7,054', () => {
  const r = run({ vary: false });
  assert.deepEqual([r.by.app.misses, r.by.admin.misses], [116, 51]);
  assert.deepEqual([r.by.admin.blocked, r.by.admin.requests, r.by.app.blocked, r.by.app.requests], [2032, 2946, 2146, 7054]);
  assert.deepEqual([m.pct(r.blocked, r.hits), m.pct(2032, 2946), m.pct(2146, 7054)], ['42.5%', '69.0%', '30.4%']);
});

test('hit rate 98.3% without Vary, 96.7% with it (160 fewer hits); a * copy keeps 98.3% and blocks none', () => {
  assert.equal(m.pct(run({ vary: false }).hits, 10000), '98.3%');
  assert.equal(m.pct(run({ vary: true }).hits, 10000), '96.7%');
  const star = run({ vary: false, wildcard: true });
  assert.deepEqual([star.hits, star.blocked], [9833, 0]);
});

test('requests 1 to 60 and 301 to 360: whoever asked first decides who is blocked', () => {
  const s0 = m.slice(run({ vary: false }), 0);
  assert.deepEqual([s0.misses[0].site, s0.hits, s0.blocked], ['app', 59, 13]);
  const s5 = m.slice(run({ vary: false }), 5);
  assert.deepEqual([s5.from, s5.to, s5.misses[0].t + 1, s5.misses[0].site, s5.blocked], [301, 360, 301, 'admin', 41]);
  assert.equal(m.slice(run({ vary: true }), 5).blocked, 0);
  assert.equal(m.slices(), 167);
});
