import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { addDays, cardsFrom, pick, schedule, SOLID_DAYS } from '../../src/assets/js/practice-questions/schedule.mjs';

const { questionsIn } = createRequire(import.meta.url)('../../lib/guide-questions.js');

const PAGE = `<h2>In brief</h2><p>x</p>
<h2>Interview questions</h2>
<h3>What is <code>PUT</code>? (junior)</h3>
<details>
<summary>Strong answer, follow-ups and red flags</summary>
<p><strong>Strong answer.</strong> See <a href="../other/">this</a> and <a href="#in-brief">above</a>, or <a href="https://example.test/">there</a>.</p>
</details>
<h3>What is <code>PUT</code>? (staff)</h3>
<details><summary>s</summary><p>two</p></details>
<h2>Practise</h2><h3>Not a question</h3>`;

test('questions come with their level, anchor and answer, and links that work from another page', () => {
  const [first, second, ...rest] = questionsIn(PAGE, '/guides/backend/a/');
  assert.equal(rest.length, 0);
  assert.equal(first.question, 'What is <code>PUT</code>?');
  assert.equal(first.level, 'junior');
  assert.match(first.anchor, /^what-is-put/);
  assert.notEqual(first.anchor, second.anchor);
  assert.match(first.answer, /href="\/guides\/backend\/other\/"/);
  assert.match(first.answer, /href="\/guides\/backend\/a\/#in-brief"/);
  assert.match(first.answer, /href="https:\/\/example\.test\/"/);
  assert.ok(!first.answer.includes('<summary>'));
});

test('a question without an answer fails the build', () => {
  assert.throws(() => questionsIn('<h2>Interview questions</h2><h3>Why? (mid)</h3><p>no details</p>', '/g/'), /needs a level and an answer/);
  assert.deepEqual(questionsIn('<h2>In brief</h2>', '/g/'), []);
});

test('solid answers wait longer each time, partly waits two days, missed is due at once', () => {
  const today = '2026-12-30';
  let card;
  for (const days of [...SOLID_DAYS, SOLID_DAYS.at(-1)]) {
    card = schedule(card, 'solid', today);
    assert.equal(card.due, addDays(today, days));
  }
  assert.deepEqual(schedule(card, 'partly', today), { streak: card.streak, due: '2027-01-01' });
  assert.deepEqual(schedule(card, 'missed', today), { streak: 0, due: today });
});

test('a session asks what is due, then what is new from different guides, then what is due soonest', () => {
  const q = (id, guide) => ({ id, guide });
  const pool = [q('due-new', 'a'), q('due-old', 'a'), q('later-far', 'a'), q('later-near', 'b'), q('a1', 'c'), q('a2', 'c'), q('a3', 'c'), q('b1', 'd'), q('e1', 'e')];
  const cards = {
    'due-new': { due: '2026-12-30' }, 'due-old': { due: '2026-12-01' },
    'later-far': { due: '2027-03-01' }, 'later-near': { due: '2027-01-02' },
  };
  const ids = pick(pool, cards, '2026-12-30', 5).map((x) => x.id);
  assert.deepEqual(ids.slice(0, 2), ['due-old', 'due-new']);
  // Three new ones, one from each of the three guides that have any.
  assert.deepEqual(ids.slice(2).map((id) => pool.find((x) => x.id === id).guide).sort(), ['c', 'd', 'e']);
  const all = pick(pool, cards, '2026-12-30', 99).map((x) => x.id);
  assert.equal(all.length, pool.length);
  assert.deepEqual(all.slice(-2), ['later-near', 'later-far']);
});

test('only cards this page could have written are read back', () => {
  const good = { streak: 2, due: '2026-12-30' };
  const stored = { cards: { a: good, b: { streak: -1, due: '2026-12-30' }, c: { streak: 1.5, due: '2026-12-30' }, d: { streak: 0 }, e: null } };
  assert.deepEqual(cardsFrom(JSON.stringify(stored)), { a: good });
  for (const text of ['5', 'true', '"text"', 'null', 'not json', null]) assert.deepEqual(cardsFrom(text), {});
});
