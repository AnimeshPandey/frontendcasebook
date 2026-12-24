import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/every-back-press-reloaded-the-page.js');
const row = (page, browser, how = 'none') => {
  const r = m.pressBack(page, browser, how);
  return [r.restored, m.ms(r.meanMs), m.kbs(r.kbPer), r.outdated, m.pct(r.outdated, r.count)];
};
const only = (key) => ({ ...m.FIXED_PAGE, [key]: true });

test('desktop Firefox: the shipped list, and each blocker alone, restores 0 of 2,000 at 453 ms', () => {
  for (const p of [m.SHIPPED, only('unload'), only('noStore'), only('socketOpen')]) assert.deepEqual(row(p, 'firefox'), [0, '453 ms', '120 KB', 0, '0%']);
  assert.equal(m.blockers(m.SHIPPED, 'firefox').length, 3);
});

test('no blockers: 2,000 of 2,000 restored in 10 ms, and 481 (24.1%) show old stock', () => {
  assert.deepEqual(row(m.FIXED_PAGE, 'firefox'), [2000, '10 ms', '0 KB', 481, '24.1%']);
});

test('Chrome: no-store on a page that used a socket still blocks; unload and an open socket do not', () => {
  assert.deepEqual(row(m.SHIPPED, 'chrome'), [0, '453 ms', '120 KB', 0, '0%']);
  assert.deepEqual(row(only('noStore'), 'chrome')[0], 0);
  const r = m.pressBack({ ...m.SHIPPED, noStore: false }, 'chrome');
  assert.deepEqual([r.restored, r.socketClosedByBrowser], [2000, 2000]);
});

test('on restore: refetch 46.1 ms and 8 KB, after 60 s 7.2% old, reload 460 ms', () => {
  assert.deepEqual(row(m.FIXED_PAGE, 'firefox', 'every'), [2000, '46.1 ms', '8 KB', 0, '0%']);
  assert.deepEqual(row(m.FIXED_PAGE, 'firefox', 'after60'), [2000, '35.3 ms', '2.3 KB', 144, '7.2%']);
  assert.deepEqual(row(m.FIXED_PAGE, 'chrome', 'reload'), [2000, '460 ms', '120 KB', 0, '0%']);
});
