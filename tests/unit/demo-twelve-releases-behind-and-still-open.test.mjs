import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { run, pct, headline, render } = await import('../../src/assets/js/demos/twelve-releases-behind-and-still-open.js');
const row = (r) => [pct(r.latestShare), r.oldestBehind, r.window, r.forcedPer1000.toFixed(1)];

test('install on the next restart: the book model row', () => {
  const r = run('restart');
  assert.deepEqual(row(r), ['67.2%', 12, 13, '0.0']);
  assert.deepEqual([r.windowByDay[0], r.windowByDay.indexOf(13) + 90, r.onFirstRelease], [7, 168, 84]);
  assert.deepEqual(r.latestByHabit.map(pct), ['97.1%', '63.1%', '15.8%']);
  assert.equal(headline(r).tone, 'bad');
});

test('ask to restart 3 days after a release: 74.6%, 9 behind, 5 versions', () => {
  assert.deepEqual(row(run('ask')), ['74.6%', 9, 5, '0.0']);
});

test('also block versions more than 2 behind: 3 versions at 24.5 forced updates', () => {
  const r = run('block');
  assert.deepEqual(row(r), ['75.3%', 2, 3, '24.5']);
  assert.equal(r.forced, 1473);
  assert.deepEqual(r.latestByHabit.map(pct), ['97.1%', '69.7%', '42.9%']);
  assert.match(headline(r).text, /^75\.3% ran the latest version, and the API had to support 3 versions, at 24\.5 forced/);
});

test('the fixed view lists all three steps', () => {
  const html = render(run('block'), true);
  for (const s of ['67.2% on the latest, the oldest 12', '74.6% on the latest, the oldest 9', '75.3% on the latest, the oldest 2', '1,473 forced updates'])
    assert.ok(html.includes(s), s);
});
