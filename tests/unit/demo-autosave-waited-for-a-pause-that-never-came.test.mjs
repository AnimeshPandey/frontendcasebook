import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/autosave-waited-for-a-pause-that-never-came.js');
const keys = m.replayKeys();
const row = (k) => Object.values(m.summary(keys, m.HANDLERS[k])).slice(0, 3);
const end = (k, how = 'crash', hidden = false) => m.ending(keys, m.HANDLERS[k], how, m.DEFAULT_AT, hidden);

test("the book's five minutes: 932 keystrokes and its four autosaves", () => {
  assert.equal(keys.length, 932);
  assert.ok(m.PASSAGE.length >= keys.length);
  assert.deepEqual(row('every'), [932, 0, 0]);
  assert.deepEqual(row('d1'), [58, 11.4, 55]);
  assert.deepEqual(row('d3'), [19, 45, 181]);
  assert.deepEqual(row('t5'), [61, 7.6, 28]);
});

test('debounce 3 s with maxWait 5 s: 59 saves, never more than 35 keystrokes lost', () => {
  assert.deepEqual(row('m5'), [59, 8.5, 35]);
});

test('crash at 4:19.5, the worst moment for debounce 3 s: 181 of 789 lost, the capped one 2', () => {
  assert.equal(m.summary(keys, m.HANDLERS.d3).worstAt, m.DEFAULT_AT);
  assert.deepEqual([end('d3').lost, end('d3').typed, m.clock(end('d3').lastSave)], [181, 789, '3:33.8']);
  assert.equal(end('m5').lost, 2);
  assert.equal(end('t5').lost, 25);
});

test('closing the tab: nothing listens in the broken one, the fixed one saves on hidden', () => {
  assert.equal(end('d3', 'close').lost, 181);
  assert.deepEqual([end('m5', 'close', true).lost, end('m5', 'close', true).flushed], [0, true]);
});

test('a minute of typing with no pause: debounce never saves, maxWait saves every 5 s', () => {
  const steady = Array.from({ length: 400 }, (_, i) => i * 150);
  assert.equal(m.saveTimes(steady, m.HANDLERS.d3, 60000).length, 0);
  assert.deepEqual(m.saveTimes(steady, m.HANDLERS.m5, 60000), Array.from({ length: 12 }, (_, i) => (i + 1) * 5000));
});
