import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildBank, liveChecks, BOOK_LEVELS } from '../../lib/question-bank.mjs';
import { parseChecks } from '../../lib/case-checks.mjs';
import { select, arrange, readParams, writeParams, score, reviewSlugs, pool, shuffle, questionId } from '../../src/assets/js/quiz/core.mjs';

const require = createRequire(import.meta.url);
const { caseHtml } = require('../../lib/case-source.js');
const { liveCases } = require('../../lib/case-navigation.js');
const data = (f) => require(`../../src/_data/fdm/${f}.json`);
const fdm = { chapters: data('chapters'), concepts: data('concepts'), parts: data('parts'), quiz: data('quiz') };
const tracks = [...new Set(liveCases.map((c) => c.track))].map((id) => ({ id, label: id }));
const bank = buildBank({ cases: liveCases, tracks, fdm, checksFor: liveChecks(caseHtml) });
const book = bank.questions.filter((q) => q.source === 'book');
const fromCases = bank.questions.filter((q) => q.source === 'case');

test('the bank holds every book question and every live case check, each with one right answer', () => {
  assert.equal(book.length, fdm.quiz.length);
  const checks = liveCases.reduce((n, c) => n + parseChecks(caseHtml(c.slug) || '').length, 0);
  assert.equal(fromCases.length, checks);
  assert.ok(fromCases.length >= 90);
  assert.equal(new Set(bank.questions.map((q) => q.id)).size, bank.questions.length, 'ids are unique');
  for (const q of bank.questions) {
    assert.ok(q.answer >= 0 && q.answer < q.options.length, `${q.id}: answer out of range`);
    assert.ok(['junior', 'mid', 'staff'].includes(q.level), `${q.id}: level ${q.level}`);
    assert.ok(q.prompt && q.why, `${q.id}: prompt and explanation`);
    assert.doesNotMatch((q.prompt + q.options.join(' ')).replace(/`[^`]*`/g, ''), /<[a-z]/i, `${q.id}: markup left outside code`);
  }
});

test('book questions take their chapter level: L3 junior, L4 and L5 mid, L6 staff', () => {
  assert.deepEqual(BOOK_LEVELS, { L3: 'junior', L4: 'mid', L5: 'mid', L6: 'staff' });
  const level = Object.fromEntries(fdm.chapters.map((c) => [c.num, c.level]));
  for (const q of book) assert.equal(q.level, BOOK_LEVELS[level[q.chapter]]);
});

test('the check parser reads data-level, defaults to mid, and keeps code as backticks', () => {
  const html = `<div class="case-check" data-check="recall" data-level="staff">
  <p class="case-check__q">Which declaration lets a flex item shrink?</p>
  <div class="case-check__options">
    <button class="case-check__opt"><code>flex-shrink: 2</code></button>
    <button class="case-check__opt" data-correct><code>min-width: 0</code></button>
  </div>
  <p class="case-check__why">It lowers the floor.</p>
</div><div class="case-check" data-check="spot">
  <p class="case-check__q">Where?</p>
  <div class="case-check__options"><button class="case-check__opt" data-correct>Here</button><button class="case-check__opt">There</button></div>
  <p class="case-check__why">Because.</p>
</div>`;
  const [a, b] = parseChecks(html);
  assert.equal(a.level, 'staff');
  assert.deepEqual(a.options, ['`flex-shrink: 2`', '`min-width: 0`']);
  assert.equal(a.correct, 1);
  assert.equal(b.level, 'mid');
});

const f = (over = {}) => ({ tracks: [], parts: [], level: '', n: 10, mode: 'learn', seed: 'abc123', ids: [], ...over });

test('the same seed and filters give the same quiz; another seed gives another', () => {
  const one = select(bank, f()).map((q) => q.id);
  assert.equal(one.length, 10);
  assert.deepEqual(select(bank, f()).map((q) => q.id), one);
  assert.notDeepEqual(select(bank, f({ seed: 'zzz999' })).map((q) => q.id), one);
  assert.equal(new Set(one).size, 10, 'no question twice');
});

test('a shared list of ids comes back exactly, in its order, whatever the filters', () => {
  const ids = select(bank, f({ n: 5 })).map((q) => q.id).reverse();
  assert.deepEqual(select(bank, f({ ids, level: 'staff', n: 20 })).map((q) => q.id), ids);
  const gone = [...ids.slice(1), 'nothere'];
  assert.equal(select(bank, f({ ids: gone, n: 5 })).length, 5, 'falls back to the seed when an id has gone');
});

test('filters hold: level, tracks and parts', () => {
  for (const q of pool(bank, f({ level: 'staff' }))) assert.equal(q.level, 'staff');
  for (const q of pool(bank, f({ parts: [3] }))) assert.equal(q.part, 3);
  const track = fromCases[0].track;
  for (const q of pool(bank, f({ tracks: [track] }))) {
    assert.ok(q.source === 'case' ? q.track === track : q.cases.some((s) => bank.cases[s].track === track));
  }
  assert.equal(pool(bank, f()).length, bank.questions.length);
  assert.equal(select(bank, f({ parts: [3], n: 20 })).length, Math.min(20, pool(bank, f({ parts: [3] })).length));
});

test('questions the reader has seen come after the unseen ones', () => {
  const first = select(bank, f({ n: 20 }));
  const seen = Object.fromEntries(first.map((q) => [q.id, 1]));
  const next = select(bank, f({ n: 20 }), seen);
  assert.ok(next.every((q) => !seen[q.id]));
});

test('shuffled options keep the right answer on the same text, the same way every time', () => {
  for (const q of bank.questions.slice(0, 200)) {
    const a = arrange(q, 'seed1');
    assert.equal(a.options[a.answer], q.options[q.answer]);
    assert.deepEqual(arrange(q, 'seed1').options, a.options);
  }
  const spots = book.slice(0, 100).map((q) => arrange(q, 's').answer);
  assert.ok(new Set(spots).size === 4, 'right answers land in every position');
  assert.deepEqual(shuffle([1, 2, 3, 4, 5], 'x'), shuffle([1, 2, 3, 4, 5], 'x'));
  assert.equal(questionId('a'), questionId('a'));
});

test('URL params round-trip and junk falls back to defaults', () => {
  const g = f({ tracks: ['react', 'accessibility'], parts: [12, 3], level: 'mid', n: 20, mode: 'timed', ids: ['abc', 'def'] });
  const back = readParams(`?${writeParams(g)}`);
  assert.deepEqual(back, { ...g, tracks: ['accessibility', 'react'], parts: [3, 12] });
  assert.deepEqual(readParams('?n=7&m=hack&l=boss&s=<x>&t=../a&p=-1,x&q=' + 'a'.repeat(30)), { tracks: [], parts: [], level: '', n: 10, mode: 'learn', seed: '', ids: [] });
});

test('the score names weak topics and the cases to re-read', () => {
  const qs = [
    { id: '1', source: 'case', track: 'react', slug: 'r1', answer: 0, cases: ['r1'] },
    { id: '2', source: 'case', track: 'react', slug: 'r2', answer: 0, cases: ['r2'] },
    { id: '3', source: 'book', part: 2, chapter: '05', answer: 1, cases: ['b1', 'b2', 'b3'] },
    { id: '4', source: 'case', track: 'css', slug: 'c1', answer: 2, cases: ['c1'] },
  ];
  const r = score(qs, [0, 1, 0, 2]);
  assert.equal(r.right, 2);
  assert.deepEqual(r.weak.map((t) => t.key), ['part:2', 'track:react']);
  assert.deepEqual(reviewSlugs(r.missed), ['r2', 'b1', 'b2']);
  assert.deepEqual(score(qs, [0, 0, 1, 2]).weak, []);
});
