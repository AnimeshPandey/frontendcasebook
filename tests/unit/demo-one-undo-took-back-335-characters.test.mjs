import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/one-undo-took-back-335-characters.js');
const all = m.replayKeys();
const stop = m.stopPoint(all);
const base = all.slice(0, stop);
const jumped = m.withAddedWord(base);
const row = (k) => Object.values(m.undoSteps(all, m.RULES[k]));
const first = (keys, k) => keys.length - m.undoOnce(keys, m.RULES[k], keys.length);
const sentence = (k) => m.pressesForSentence(base, m.RULES[k], m.lastSentenceStart(base));

test("the book's 3,003 keystrokes under each rule", () => {
  assert.equal(all.length, 3003);
  assert.deepEqual(row('key'), [3003, 1, 1]);
  assert.deepEqual(row('ms500'), [68, 44.2, 94]);
  assert.deepEqual(row('s2'), [32, 93.8, 335]);
  assert.deepEqual(row('word'), [515, 5.8, 9]);
  assert.deepEqual(row('wordOnly'), [515, 5.8, 9]);
  assert.ok(Object.values(m.BANK_LENGTHS).every(Boolean));
});

test("Tobias's moment: 2,034 keys in, one press under each rule", () => {
  assert.deepEqual([stop, base.at(-1).ch, m.stepStarts(base, m.RULES.s2).at(-1)], [2034, '.', 1699]);
  assert.deepEqual(['key', 'ms500', 's2', 'word'].map((k) => first(base, k)), [1, 83, 335, 8]);
  assert.equal(base.slice(1699).filter((k) => k.ch === '.').length, 5);
  const gap = (i) => Math.round((base[i].at - base[i - 1].at) / 10) / 100;
  assert.deepEqual([gap(1699), gap(m.undoOnce(base, m.RULES.ms500, stop)), Math.round((base[2033].at - base[1699].at) / 100) / 10], [3.16, 0.71, 51.1]);
  assert.deepEqual(base.slice(1700).flatMap((k, i) => (base[1699 + i].ch === '.' ? [gap(1700 + i)] : [])), [1.36, 1.49, 1.39, 1.24]);
  assert.deepEqual([sentence('key'), sentence('word')], [{ presses: 94, chars: 94 }, { presses: 14, chars: 94 }]);
  assert.deepEqual(sentence('s2'), { presses: 1, chars: 335 });
});

test('a word typed two words back 0.8 s later', () => {
  assert.deepEqual(['key', 'ms500', 's2', 'word', 'wordOnly'].map((k) => first(jumped, k)), [1, 4, 339, 4, 12]);
  const doc = m.docOrder(jumped).map((i) => m.letters(jumped)[i]).join('');
  assert.ok(doc.endsWith('not channel morning.'));
});
