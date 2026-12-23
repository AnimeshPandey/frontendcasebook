import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { FRAME_PX, tally, place, acceptResize, frameDoc } = await import('../../src/assets/js/demos/the-send-button-below-the-frame.js');

test('the fixed frame is the form height on the 480 px test page: 520 px', () => {
  assert.equal(FRAME_PX, 520);
});

test('one fixed height: 6 of 12 cut off at load (1 hidden), 12 of 12 with errors (8 hidden)', () => {
  assert.deepEqual([tally('broken').cut, tally('broken').hidden], [6, 1]);
  assert.deepEqual([tally('broken', true).cut, tally('broken', true).hidden], [12, 8]);
  assert.deepEqual([place(272, 'broken').height, place(272, 'broken').hidden], [596, true]);
  assert.deepEqual([place(320, 'broken').height, place(320, 'broken').cut], [578, 42]);
});

test('reported height: 0 cut off, frames 482 to 596 px at load and 548 to 734 px with errors', () => {
  assert.deepEqual(tally('fixed'), { cut: 0, hidden: 0, total: 12, low: 482, high: 596 });
  assert.deepEqual(tally('fixed', true), { cut: 0, hidden: 0, total: 12, low: 548, high: 734 });
});

test('the loader accepts only its own frame, its protocol, major version 1 and a sane height', () => {
  const win = {};
  const ok = { protocol: 'helpdesk-widget', version: '1.4', type: 'resize', height: 578 };
  assert.equal(acceptResize({ source: win, data: ok }, win), 578);
  assert.equal(acceptResize({ source: {}, data: ok }, win), null);
  assert.equal(acceptResize({ source: win, data: { ...ok, version: '2.0' } }, win), null);
  assert.equal(acceptResize({ source: win, data: { ...ok, height: 99999 } }, win), null);
  assert.equal(acceptResize({ source: win, data: { ...ok, height: '578' } }, win), null);
});

test('the frame posts to the host origin it was given, never to "*"', () => {
  const doc = frameDoc(false, 'https://shop.example');
  assert.match(doc, /const HOST = "https:\/\/shop\.example";/);
  assert.doesNotMatch(doc, /'\*'|"\*"/);
});
