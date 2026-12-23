import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { firstVisit, returnVisit, ANSWERS } = await import('../../src/assets/js/demos/seven-tags-before-the-banner.js');
const names = (xs) => xs.map((s) => s.name);

test('scripts in the head: 7 optional scripts and 8 cookies before the answer, all refused on Reject all', () => {
  const t = firstVisit('head', ANSWERS.reject.granted);
  assert.equal(t.before.length, 7);
  assert.equal(t.cookiesBefore.length, 8);
  assert.equal(t.refused.length, 7);
  assert.equal(t.refusedCookies.length, 8);
  assert.equal(returnVisit('head', ANSWERS.reject.granted).refused.length, 7);
  assert.equal(firstVisit('head', ANSWERS.analytics.granted).refusedCookies.length, 5);
});

test('holding back only the ad tags still runs 4 optional scripts and sets 5 cookies first', () => {
  const t = firstVisit('marketing-waits', []);
  assert.equal(t.before.length, 4);
  assert.equal(t.cookiesBefore.length, 5);
});

test('the gated loader runs nothing optional before a yes and nothing refused after', () => {
  for (const a of Object.values(ANSWERS)) {
    assert.equal(firstVisit('gated', a.granted).before.length, 0);
    assert.equal(firstVisit('gated', a.granted).refused.length, 0);
  }
  const t = firstVisit('gated', ANSWERS.analytics.granted);
  assert.deepEqual(names(t.ran), ['analytics', 'session replay']);
  assert.equal(t.cookies.length, 3);
  const back = returnVisit('gated', ANSWERS.analytics.granted);
  assert.equal(back.banner, false);
  assert.deepEqual(names(back.ran), ['analytics', 'session replay']);
  assert.equal(returnVisit('gated', ANSWERS.reject.granted).ran.length, 0);
});
