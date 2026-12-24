import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/sharp-on-the-laptop-blank-on-the-phone.js');
const pick = (r) => [r.frames, r.meanDraws, r.p95Draws, r.maxDraws, r.memMB];

test("chapter 38's table at devicePixelRatio 2: 2,293 frames, 260 / 15 and 41 / 17 and 556, 7.3 and 48 MiB", () => {
  const r = m.minute(2);
  assert.deepEqual(pick(r.full), [2293, 260, 260, 260, 7.3]);
  assert.deepEqual(pick(r.blit), [2293, 15, 31, 41, 7.3]);
  assert.deepEqual(pick(r.tiles), [2293, 17, 16, 556, 48]);
});

test('the tall canvas: 10,000 draws once, 0 per frame, 293 MiB at 2, 40 times the screen-sized one', () => {
  const r = m.minute(2);
  assert.deepEqual([r.whole.loadDraws, r.whole.maxDraws, r.whole.memMB, r.whole.store.w, r.whole.store.h], [10000, 0, 293, 1600, 48000]);
  assert.equal(r.whole.store.mib / r.blit.store.mib, 40);
});

test('at 3 the tall bitmap is 2,400 x 72,000 and over Chromium\'s 65,535; the screen-sized one is 16.5 MiB', () => {
  const r = m.minute(3);
  assert.deepEqual([r.whole.store.w, r.whole.store.h, r.whole.store.fits, r.whole.memMB], [2400, 72000, false, 659.2]);
  assert.deepEqual([r.blit.store.fits, r.blit.memMB, m.minute(1).blit.memMB, m.minute(1).whole.memMB], [true, 16.5, 1.8, 73.2]);
});

test('at 2, 1,366 rows pass the limit and 1,365 do not; the fe-depth test holds', () => {
  assert.deepEqual([m.backingStore(800, 1366 * 24, 2).fits, m.backingStore(800, 1365 * 24, 2).fits], [false, true]);
  for (const dpr of [1, 2, 3]) assert.equal(m.backingStore(800, 600, dpr).fits, true);
  assert.deepEqual([m.backingStore(800, 600, 2).w, m.backingStore(800, 600, 2).h], [1600, 1200]);
});
