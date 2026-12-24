import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-total-that-disagreed-with-the-invoice.js');
const month = m.prices(1_000_000);

test("the book's 1,000,000 prices: $49,975,805.13; f32 off by $213.13, $2.87 and $1.13", () => {
  assert.equal(m.invoiceCents(month), 4_997_580_513);
  assert.deepEqual(['running', 'pairwise', 'kahan'].map((k) => m.compute(k, 1_000_000).off), [-21_313, 287, -113]);
  assert.deepEqual([m.f32Pairwise(month), m.f32Kahan(month), m.f32Running(month)], [49_975_808, 49_975_804, 49_975_592]);
  assert.equal(m.compute('kahan', 1_000_000).nearest, 49_975_804);
});

test('f32 spacing: under a cent below $131,072, $0.015625 past it, $2 past 2^24, $4 at the total', () => {
  assert.deepEqual([131_071.99, 131_072, 16_777_216, 49_975_805.13].map(m.f32Gap), [0.0078125, 0.015625, 2, 4]);
});

test('small totals hide it: 1,000 items match to the cent, 10,000 are a cent off', () => {
  assert.equal(m.invoiceCents(m.prices(1_000)), 5_032_784);
  assert.deepEqual([m.compute('pairwise', 1_000).off, m.compute('running', 1_000).off, m.compute('pairwise', 10_000).off], [0, 4, 1]);
});

test('one u32 total wraps to $7,026,132.17; blocks of 256 are exact, 3,907 blocks, largest $14,387.78', () => {
  assert.equal(m.u32Total(month), 702_613_217);
  assert.equal(m.compute('u32', 1_000_000).off, -4_294_967_296);
  assert.deepEqual(m.u32Blocks(month), { totalCents: 4_997_580_513, largest: 1_438_778, blocks: 3_907 });
  for (const n of m.SIZES) assert.equal(m.compute('blocks', n).off, 0);
  assert.equal(Math.floor(m.U32_MAX / 256), 16_777_215);
});

test('f64 dollars round to the right cents, off by $1.2e-6; MAX_SAFE_INTEGER cents is about $90 trillion', () => {
  const r = m.compute('f64', 1_000_000);
  assert.deepEqual([r.off, r.rawOff.toExponential(1)], [0, '1.2e-6']);
  assert.equal(Number.MAX_SAFE_INTEGER, 9_007_199_254_740_991); // cents: $90,071,992,547,409.91
});
