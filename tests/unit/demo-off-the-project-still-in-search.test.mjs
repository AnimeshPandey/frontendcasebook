import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { DAYS, LEAVE, OFFLINE, SYNC, exposure, mulberry32, removedAt, week, workspace, year } = await import('../../src/assets/js/demos/off-the-project-still-in-search.js');

test('seed 143 reproduces the book chapter: 55,360.7, 891.6, 30.3 and 1.9 rows a day per device', () => {
  const ws = workspace(mulberry32(143), 200, 40, 60_000);
  assert.deepEqual(SYNC.map((s) => Object.values(exposure(ws, s))), [[55360.7, 59933, 365], [891.6, 5464, 359], [30.3, 4603, 24], [1.9, 4574, 23]]);
});

test('the year: 361 of 410 moves leave text behind with the Monday rebuild, 12 with the purge, all offline', () => {
  const broken = year('index');
  const fixed = year('purge');
  assert.deepEqual([broken.notAllowed, broken.moves, broken.stayed, broken.longest], [30.3, 410, 361, 24]);
  assert.deepEqual([fixed.notAllowed, fixed.moves, fixed.stayed, fixed.offline, fixed.longest], [1.9, 410, 12, 12, 23]);
});

test("Soraya's week: search finds 1,200 Harbor rows Thursday to Sunday with the rebuild, none with the purge", () => {
  assert.deepEqual(week('index').days.map((d) => [d.day, d.table, d.found]), [['Thursday', 0, 1200], ['Friday', 0, 1200], ['Saturday', 0, 1200], ['Sunday', 0, 1200], ['Monday', 0, 0]]);
  assert.equal(week('purge').exposed, 0);
});

test('offline Thursday to Saturday: Harbor stays 4 days with the rebuild and 3 with the purge, until Sunday', () => {
  assert.deepEqual([week('index', OFFLINE).exposed, week('index', OFFLINE).tableDays, week('purge', OFFLINE).exposed], [4, 3, 3]);
  assert.equal(week('purge', OFFLINE).days[3].found, 0);
});

test("the week's store agrees with the chapter's removedAt for every offline pattern", () => {
  for (let mask = 0; mask < 32; mask++) {
    const offline = [0, 1, 2, 3, 4].filter((i) => mask & (1 << i)).map((i) => LEAVE + i);
    if (offline.length === 5) continue;
    const u = { online: Array.from({ length: DAYS }, (_, d) => !offline.includes(d)), resets: [] };
    for (const id of ['index', 'purge']) assert.equal(week(id, offline).exposed, Math.min(5, removedAt(u, LEAVE, SYNC.find((s) => s.id === id)) - LEAVE));
  }
});
