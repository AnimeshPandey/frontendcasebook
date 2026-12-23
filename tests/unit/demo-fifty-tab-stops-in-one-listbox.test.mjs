import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { PEOPLE, NAVS, keyCosts, reachCost, nextIndex, tabIndexes } = await import('../../src/assets/js/demos/fifty-tab-stops-in-one-listbox.js');

test('50 teammates: 51 presses of Tab to pass the list with every option a tab stop, 2 with roving', () => {
  assert.equal(PEOPLE.length, 50);
  assert.equal(new Set(PEOPLE).size, 50);
  assert.deepEqual(reachCost(50, NAVS[0]), { meanKeys: 25.5, worstKeys: 50, passKeys: 51 });
  assert.deepEqual(reachCost(50, NAVS[1]), { meanKeys: 25.5, worstKeys: 50, passKeys: 2 });
  assert.deepEqual(reachCost(50, NAVS[2]), { meanKeys: 13.5, worstKeys: 26, passKeys: 2 });
  assert.deepEqual(reachCost(50, NAVS[3]), { meanKeys: 4.9, worstKeys: 8, passKeys: 2 });
});

test('Gita, option 26, costs 26 presses until paging brings it to 8', () => {
  const g = PEOPLE.indexOf('Gita');
  assert.equal(g + 1, 26);
  assert.deepEqual(NAVS.map((nav) => keyCosts(50, nav)[g]), [26, 26, 26, 8]);
});

test('roving tabindex keeps exactly one tabindex 0; every-option keeps 50', () => {
  assert.equal(tabIndexes(50, 7, true).filter((t) => t === 0).length, 1);
  assert.equal(tabIndexes(50, 7, true)[7], 0);
  assert.equal(tabIndexes(50, 0, false).filter((t) => t === 0).length, 50);
});

test('keys clamp at the ends and page by 10', () => {
  assert.equal(nextIndex('ArrowUp', 0, 50), 0);
  assert.equal(nextIndex('ArrowDown', 49, 50), 49);
  assert.equal(nextIndex('End', 3, 50), 49);
  assert.equal(nextIndex('Home', 30, 50), 0);
  assert.equal(nextIndex('PageDown', 45, 50), 49);
  assert.equal(nextIndex('PageUp', 25, 50), 15);
  assert.equal(nextIndex('a', 5, 50), null);
});
