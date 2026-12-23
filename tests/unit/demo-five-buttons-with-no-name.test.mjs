import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { treeFor, runTasks, expected, accName } = await import('../../src/assets/js/demos/five-buttons-with-no-name.js');

const unnamed = (mode, role) => treeFor(mode).filter((n) => n.role === role && !n.name).length;

test('broken: five unnamed buttons and one unnamed textbox; fixed: none', () => {
  assert.deepEqual([unnamed('broken', 'button'), unnamed('broken', 'textbox')], [5, 1]);
  assert.deepEqual([unnamed('fixed', 'button'), unnamed('fixed', 'textbox')], [0, 0]);
});

test('first broken run: 7 of 12 done, 11 wrong presses, 3 archived, 2 gave up', () => {
  const r = runTasks(treeFor('broken'), 1);
  assert.deepEqual([r.done, r.wrong, r.archived, r.gaveUp, r.presses], [7, 11, 3, 2, 24]);
  assert.ok(r.rows.flatMap((row) => row.log).filter((s) => s.id === 'comment').every((s) => s.of === 1));
});

test('over every guess: 5.5 of 12 finish and 3.5 are archived on average', () => {
  const e = expected(treeFor('broken'));
  assert.deepEqual([e.done.toFixed(4), e.archived.toFixed(4)], ['5.4675', '3.5175']);
});

test('fixed: 12 of 12 in 21 presses, whatever the seed', () => {
  for (const seed of [1, 2, 99]) {
    const r = runTasks(treeFor('fixed'), seed);
    assert.deepEqual([r.done, r.wrong, r.archived, r.presses], [12, 0, 0, 21]);
  }
});

test('an icon marked aria-hidden adds nothing to the name; aria-label and title do', () => {
  const el = (tagName, attrs = {}, childNodes = []) => ({ nodeType: 1, tagName, childNodes, getAttribute: (k) => attrs[k] ?? null });
  const icon = el('svg', { 'aria-hidden': 'true' }, [{ nodeType: 3, nodeValue: 'archive' }]);
  assert.equal(accName(el('BUTTON', {}, [icon])), '');
  assert.equal(accName(el('BUTTON', { 'aria-label': 'Archive issue' }, [icon])), 'Archive issue');
  assert.equal(accName(el('BUTTON', { title: 'Archive issue' }, [icon])), 'Archive issue');
});
