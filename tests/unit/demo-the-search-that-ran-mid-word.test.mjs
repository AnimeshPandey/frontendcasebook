import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-search-that-ran-mid-word.js');
const pick = (o) => {
  const r = m.typeStation(o);
  return [r.accepted, r.requests, r.whileComposing, r.unconverted, r.changedWhileComposing, r.blanks];
};

test('every input event inside a word is composing, and none follows compositionend', () => {
  const ev = m.keystrokes();
  let composing = false;
  for (const e of ev) {
    if (e.type === 'compositionstart') composing = true;
    if (e.type === 'compositionend') composing = false;
    if (e.type === 'input') assert.ok(composing && e.isComposing);
  }
  assert.equal(ev.filter((e) => e.type === 'input').length, 19);
});

test('searching on every input: 9 requests mid-word, 8 unconverted, list changes 5 times, Enter accepts 新宿', () => {
  assert.deepEqual(pick({}), ['新宿', 9, 9, 8, 5, 2]);
  assert.deepEqual(pick({ browser: 'safari' }), ['新宿', 9, 9, 8, 5, 2]);
});

test('a 300 ms debounce cuts it to 2 requests, still mid-word, and Enter still accepts 新宿', () => {
  assert.deepEqual(pick({ debounceMs: 300 }), ['新宿', 2, 2, 1, 1, 0]);
});

test('the fix: 2 requests after compositionend and 新宿三丁目 in either event order', () => {
  for (const browser of ['chrome', 'safari']) assert.deepEqual(pick({ fixed: true, browser }), [m.TARGET, 2, 0, 0, 0, 0]);
  assert.equal(m.typeStation({ fixed: true, skip229: false }).accepted, m.TARGET);
});

test("Safari without the keyCode 229 check: the late Enter accepts 新宿", () => {
  assert.deepEqual(pick({ fixed: true, browser: 'safari', skip229: false }), ['新宿', 1, 0, 0, 0, 0]);
});
