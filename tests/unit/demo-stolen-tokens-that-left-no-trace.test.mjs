import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { sessions, revoke, stolenTokens, tokenTimes, clock, BAD_FROM, BAD_TO } = await import('../../src/assets/js/demos/stolen-tokens-that-left-no-trace.js');
const list = sessions();
const pick = (r) => [r.stolen, r.usable, r.signedOut, r.needless];

test('fixing the code alone leaves all 99 stolen sessions working, from 176 tokens', () => {
  const r = revoke(list, 'none');
  assert.deepEqual([r.people, r.tokens, ...pick(r)], [400, 176, 99, 99, 0, 0]);
});

test('revoking by build id signs out 95 and misses 4 tabs that never called the API', () => {
  const r = revoke(list, 'build');
  assert.deepEqual(pick(r), [99, 4, 95, 0]);
  assert.deepEqual(r.missed.map((m) => [m.id, clock(m.at)]), [[25, '14:09'], [127, '14:02'], [250, '15:28'], [385, '14:24']]);
});

test('revoking by token window misses none and signs out 125, 26 with nothing stolen', () => {
  assert.deepEqual(pick(revoke(list, 'window')), [99, 0, 125, 26]);
  assert.deepEqual(pick(revoke(list, 'all')), [99, 0, 400, 301]);
});

test('every stolen token was issued in the window, and session 6 was signed out for an old tab', () => {
  assert.ok(list.flatMap(stolenTokens).every((h) => h >= BAD_FROM && h < BAD_TO));
  const old = list[5].tabs[0];
  assert.deepEqual([stolenTokens(list[5]).length, clock(old.start)], [0, '09:26']);
  assert.ok(tokenTimes(old).some((h) => h >= BAD_FROM && h < BAD_TO));
  const opened = list.filter((s) => !stolenTokens(s).length && revoke([s], 'window').signedOut)
    .map((s) => Math.min(...s.tabs.filter((t) => t.start < BAD_FROM && tokenTimes(t).some((h) => h >= BAD_FROM)).map((t) => t.start)));
  assert.deepEqual([opened.length, clock(Math.min(...opened)), clock(Math.max(...opened))], [26, '07:35', '13:48']);
});
