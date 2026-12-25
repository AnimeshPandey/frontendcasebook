import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-second-click-landed-on-authorize.js');

test('the book model: 1,522 swaps get past frame-ancestors, 4,520 framed attempts do not', () => {
  const d = m.day('none');
  assert.deepEqual([d.attempts, d.framedStopped, d.swaps, d.hijacked], [10000, 4520, 1522, 1522]);
  assert.deepEqual([d.people, d.assistive, d.touch, d.lockedOut, d.extraStep], [10000, 363, 2488, 0, 0]);
});

test('disabled button: no swaps, 363 locked out; press again: no swaps, none locked out, 363 press twice', () => {
  const off = m.day('disable');
  const again = m.day('again');
  assert.deepEqual([off.hijacked, off.lockedOut, off.extraStep], [0, 363, 0]);
  assert.deepEqual([again.hijacked, again.lockedOut, again.extraStep], [0, 0, 363]);
});

test('the three visitors in the demo', () => {
  assert.deepEqual(m.gate(m.TIMELINE.swap, 'none').accepted[0], 40);
  assert.deepEqual(m.gate(m.TIMELINE.swap, 'again'), { accepted: [], prompted: [40] });
  assert.deepEqual(m.gate(m.TIMELINE.mouse, 'again'), { accepted: [900], prompted: [] });
  assert.deepEqual(m.gate(m.TIMELINE.assistive, 'again'), { accepted: [3500], prompted: [2000] });
  assert.deepEqual(m.gate(m.TIMELINE.assistive, 'disable').accepted, []);
});

test('the book challenge: focus clears a gesture and a prompt', () => {
  const ev = [[0, 'keydown'], [10, 'focus'], [20, 'click'], [30, 'focus'], [900, 'click']].map(([t, type]) => ({ t, type }));
  assert.deepEqual(m.gate(ev, 'again'), { accepted: [], prompted: [20, 900] });
});
