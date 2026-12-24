import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dayNumber, puzzleFor, guess, shareText, TRIES } from '../../src/assets/js/tools/spot.mjs';

const puzzles = JSON.parse(readFileSync(new URL('../../lib/spot.json', import.meta.url)));
const manifest = JSON.parse(readFileSync(new URL('../../src/_data/manifest.json', import.meta.url)));
const live = new Set(manifest.cases.filter((c) => c.status === 'live').map((c) => c.slug));

test('every puzzle is from a live case, with its bug lines inside the snippet', () => {
  const seen = new Set();
  for (const p of puzzles) {
    assert.ok(live.has(p.slug), p.slug);
    assert.ok(!seen.has(p.slug), `${p.slug} twice`);
    seen.add(p.slug);
    assert.ok(p.code.length >= 2 && p.code.length <= 14, p.slug);
    assert.ok(p.bug.length && p.bug.every((l) => Number.isInteger(l) && l >= 1 && l <= p.code.length), p.slug);
    assert.ok(p.code.length - p.bug.length >= 1, `${p.slug} has no wrong line to pick`);
    assert.ok(p.why && p.fix, p.slug);
  }
});

test('the day number counts local calendar days from launch', () => {
  assert.equal(dayNumber(new Date(2026, 11, 24, 0, 1)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 24, 23, 59)), 1);
  assert.equal(dayNumber(new Date(2026, 11, 25, 0, 0)), 2);
  assert.equal(dayNumber(new Date(2027, 2, 28, 12)), 95);
});

test('the puzzles repeat in order once they run out', () => {
  const list = ['a', 'b', 'c'];
  assert.deepEqual([1, 2, 3, 4, 7].map((n) => puzzleFor(n, list)), ['a', 'b', 'c', 'a', 'a']);
  assert.equal(puzzleFor(0, list), 'c');
});

test('a guess ends on the first bug line or after three tries', () => {
  const p = { bug: [3, 5] };
  assert.deepEqual(guess(p, [1]), { found: false, tries: 1, over: false });
  assert.deepEqual(guess(p, [1, 5]), { found: true, tries: 2, over: true });
  assert.deepEqual(guess(p, [1, 2, 4]), { found: false, tries: TRIES, over: true });
});

test('the shared result shows each try and no snippet text', () => {
  const p = { bug: [3], code: ['secret()', 'b', 'c'] };
  assert.equal(shareText(4, { ...p, title: 'Derived state' }, [1, 3], 'https://x.test/'), 'Spot the bug #4: Derived state\nFound it on try 2 of 3 🟥🟩\nhttps://x.test/');
  assert.equal(shareText(null, p, [1, 2, 1], 'u'), 'Spot the bug\nMissed it in 3 tries 🟥🟥🟥\nu');
});
