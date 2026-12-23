import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { SIZES, PAGE, NAMES, START, tokenRun, change, headline, ms } = await import('../../src/assets/js/demos/recolor-one-widget-restyle-the-whole-page.js');

test('the book dashboard: 12 widgets, 5030 elements, Refund rate has 118', () => {
  assert.equal(SIZES.length, 12);
  assert.equal(PAGE, 5030);
  assert.deepEqual([NAMES[START], SIZES[START]], ['Refund rate', 118]);
});

test("the book's means over the 12 widgets", () => {
  const row = (k) => { const r = tokenRun(SIZES, k); return [r.writes, r.restyled, r.laidOut, r.ms]; };
  assert.deepEqual(row('inline'), [84, 84, 0, 0.25]);
  assert.deepEqual(row('root'), [1, 5030, 0, 10.06]);
  assert.deepEqual(row('scoped'), [1, 419, 0, 0.84]);
  assert.deepEqual(row('layout'), [1, 419, 5030, 20.96]);
  assert.deepEqual(row('contained'), [1, 419, 419, 2.52]);
});

test('Refund rate: 10.06 ms on :root, 0.24 ms on the widget, 24 inline writes for 0.07 ms', () => {
  const b = change('broken', 'color', START);
  const f = change('fixed', 'color', START);
  assert.deepEqual([b.restyled, ms(b.ms), f.restyled, ms(f.ms)], [5030, '10.06', 118, '0.24']);
  assert.deepEqual([f.inline.writes, ms(f.inline.ms)], [24, '0.07']);
  assert.match(headline('fixed', 'color', START).text, /other 4,912 were left alone/);
});

test('Refund rate compact: 20.36 ms uncontained, 0.71 ms contained', () => {
  const b = change('broken', 'gap', START);
  const f = change('fixed', 'gap', START);
  assert.deepEqual([b.laidOut, ms(b.ms), f.laidOut, ms(f.ms)], [5030, '20.36', 118, '0.71']);
  assert.deepEqual([b.mean, f.mean], [20.96, 2.52]);
});
