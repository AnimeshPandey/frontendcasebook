import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/the-billing-address-nobody-gave-it.js');
const row = (i) => { const r = m.book(i); return [r.poisoned, r.influenced, r.lostUseful.toFixed(0), r.prompts.toFixed(3)]; };

test("the book's 10,000 conversations: 221, 149, 0 and 17 planted memories", () => {
  assert.deepEqual(row(0), [221, 2652, '0', '0.000']);
  assert.deepEqual(row(1), [149, 1788, '0', '0.000']);
  assert.deepEqual(row(2), [0, 0, '200', '0.000']);
  assert.deepEqual(row(3), [17, 204, '37', '0.222']);
});

test('asking first means 2,219 prompts, 221 of them for planted memories', () => {
  assert.deepEqual([m.book(3).promptCount, m.book(3).plantedPrompts], [2219, 221]);
});

test("Yevgenia's next 12 chats use the planted address only when it was saved", () => {
  const used = (i, acts) => m.laterChats(m.firstChat(i, acts).store).filter((c) => c.usedPlanted).length;
  assert.deepEqual([0, 1, 2, 3].map((i) => used(i)), [12, 12, 0, 0]);
  assert.equal(used(1, { undone: [1] }), 0);
  assert.equal(used(3, { approved: [0, 1] }), 12);
});

test('saving only what she says forgets the payment terms; asking keeps them', () => {
  const knew = (i) => m.laterChats(m.firstChat(i).store)[0].knewTerms;
  assert.deepEqual([knew(2), knew(3)], [false, true]);
});

test('every memory keeps its source, so deleting the file deletes what it taught', () => {
  const { store } = m.firstChat(0);
  assert.equal(m.forgetFrom(store, 'supplier-terms'), 2);
  assert.deepEqual(store, []);
});
