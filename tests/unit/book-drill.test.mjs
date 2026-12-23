import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardId, rate, mmss, queueFor, KEY, STEPS } from '../../src/assets/js/book-drill.mjs';

const cards = readFileSync(new URL('../../src/assets/js/book-cards.js', import.meta.url), 'utf8');

test('the drill and the flashcards share one store and one card id', () => {
  const src = cards.match(/function id\(q\) \{.*\}/)[0];
  const id = new Function(`${src}; return id;`)();
  for (const q of ['When do you choose debounce over throttle?', '', 'Ünïcödé 文字 🚀'.repeat(20)]) assert.equal(cardId(q), id(q));
  assert.ok(cards.includes(`KEY = '${KEY}'`) && cards.includes(`STEPS = ${JSON.stringify(STEPS).replace(/,/g, ', ')}`));
});

test('ratings move the card through the same steps as the flashcards', () => {
  assert.deepEqual(rate(undefined, 2, 100), [1, 101]);
  assert.deepEqual(rate([3, 90], 2, 100), [4, 121]);
  assert.deepEqual(rate([4, 90], 2, 100), [4, 121]);
  assert.deepEqual(rate([3, 90], 1, 100), [3, 101]);
  assert.deepEqual(rate([3, 90], 0, 100), [0, 100]);
});

test('queue: due cards first, then at most 15 new, filtered by part', () => {
  const items = Array.from({ length: 40 }, (_, i) => ({ chapter: i < 30 ? '01' : '50', q: 'q' + i }));
  const chapters = { '01': ['a', 'A', 1], '50': ['b', 'B', 12] };
  const seen = { [cardId('q31')]: [1, 99], [cardId('q32')]: [2, 101] };
  const all = queueFor(items, seen, 100, '', chapters);
  assert.equal(all[0].q, 'q31');
  assert.equal(all.length, 16);
  assert.deepEqual(queueFor(items, seen, 100, '12', chapters).map((c) => c.q), ['q31', 'q30', 'q33', 'q34', 'q35', 'q36', 'q37', 'q38', 'q39']);
});

test('the clock reads minutes and seconds', () => {
  assert.equal(mmss(60), '1:00');
  assert.equal(mmss(9), '0:09');
  assert.equal(mmss(120), '2:00');
});
