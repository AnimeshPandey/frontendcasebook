import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-drawer-that-flew-off-screen.js');

test("the book's table: Euler 1.000 at 16.7 ms and 6.51e+3 at 250 ms; substeps 1.000", () => {
  assert.equal(m.springEuler(1 / 60, 2).peak.toFixed(3), '1.000');
  assert.equal(m.springEuler(0.25, 2).peak.toExponential(2), '6.51e+3');
  const s = m.springSubstepped(0.25, 2);
  assert.deepEqual([s.peak.toFixed(3), s.final.toFixed(3)], ['1.000', '1.000']);
  assert.equal(m.simulate('broken', 250).peak, m.springEuler(0.25, 2).peak);
});

test('250 ms frames: 8 frames, 7 off screen, ends at 6,507; fixed runs 60 substeps', () => {
  const b = m.simulate('broken', 250);
  assert.deepEqual(b.path.map((p) => m.fmt(p.x)), ['0.000', '10.6', '\u221237.2', '123.5', '\u2212354.6', '973.3', '\u22122,552', '6,507']);
  assert.deepEqual([b.path.length, b.off, m.fmt(b.final)], [8, 7, '6,507']);
  assert.deepEqual([m.simulate('fixed', 250).substeps, m.fmt(m.simulate('fixed', 250).peak)], [60, '1.000']);
});

test('100 ms 1.700, 150 ms 9.811; one 250 ms frame 1.639; one 1 s frame 5.653, back from the right', () => {
  assert.deepEqual([100, 150].map((ms) => m.fmt(m.simulate('broken', ms).peak)), ['1.700', '9.811']);
  assert.equal(m.fmt(m.simulate('broken', 250, true).peak), '1.639');
  const h = m.simulate('broken', 1000, true);
  assert.deepEqual([m.fmt(h.peak), h.lastOff.x > 2, m.fmt(h.final)], ['5.653', true, '1.000']);
  for (const first of [false, true]) for (const ms of m.FRAME_MS) assert.equal(m.fmt(m.simulate('fixed', ms, first).peak), '1.000');
});

test('semi-implicit, one step per 100 ms frame: 4.92e+8; Euler grows past 26/170 s; settles in 750 ms', () => {
  assert.equal(m.simulate('semi', 100).peak.toExponential(2), '4.92e+8');
  assert.ok(Math.abs(m.springEuler(0.15, 60).final - 1) < 1e-3 && Math.abs(m.springEuler(0.16, 60).final) > 1e9);
  assert.equal(m.settledAt(m.simulate('fixed', 16.7).path, 0.001).toFixed(3), '0.750');
  assert.equal(3600 / m.MAX_STEP, 864000);
});
