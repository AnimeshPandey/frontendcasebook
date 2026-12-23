import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { attack, legit, allowRequest, probe, respond, scriptEvent } = await import('../../src/assets/js/demos/xs-leaks-and-fetch-metadata.js');

test('with no policy, load and error events read the code 730614 in 27 probes', () => {
  const r = attack(false);
  assert.equal(r.known, '730614');
  assert.equal(r.probes, 27);
  assert.equal(scriptEvent(respond(probe('from:bank code: 7'), false)), 'load');
  assert.equal(scriptEvent(respond(probe('from:bank code: 8'), false)), 'error');
});

test('with the isolation policy, ten 403s at the first digit and no digit learned', () => {
  const r = attack(true);
  assert.equal(r.known, '');
  assert.equal(r.probes, 10);
  assert.equal(respond(probe('from:bank code: 7'), true), 403);
});

test('all 4 legitimate requests get 200 in both versions', () => {
  for (const isolate of [false, true]) assert.deepEqual(legit(isolate).map((l) => l.status), [200, 200, 200, 200]);
});

test('the policy allows old browsers and refuses POST and embed navigations', () => {
  assert.equal(allowRequest({ path: '/api/search' }).allow, true);
  assert.equal(allowRequest({ site: 'cross-site', mode: 'navigate', method: 'POST', dest: 'document', path: '/search' }).allow, false);
  assert.equal(allowRequest({ site: 'cross-site', mode: 'navigate', method: 'GET', dest: 'embed', path: '/inbox' }).allow, false);
  assert.equal(allowRequest({ site: 'cross-site', mode: 'navigate', method: 'GET', dest: 'iframe', path: '/widget' }).allow, true);
});
