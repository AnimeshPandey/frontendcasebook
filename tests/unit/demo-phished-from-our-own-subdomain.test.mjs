import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const m = await import('../../src/assets/js/demos/phished-from-our-own-subdomain.js');
const pick = ({ accepted, refused, redirects }) => [accepted, refused, redirects];

test("the book's campaign: 1,180 of 10,000 open the promo page and 727 approve the passkey prompt", () => {
  assert.deepEqual(m.campaign(m.mulberry32(75), 10000), { visited: 1180, approved: 727 });
  const by = {};
  for (const o of m.signInOrigins(m.mulberry32(750), 1000)) by[o] = (by[o] || 0) + 1;
  assert.deepEqual(by, {
    'https://example.com': 448, 'https://www.example.com': 192, 'https://app.example.com': 311, 'https://shop.example.com': 49,
  });
});

test('five setups: phished accepted, real refused, real redirected, as in chapter 75', () => {
  assert.deepEqual(m.ORIGIN_CHECKS.map((c) => pick(m.model(c))), [
    [727, 0, 0], [0, 552, 0], [0, 49, 0], [0, 0, 0], [0, 0, 1000],
  ]);
});

test('the browser offers an example.com passkey on promo.example.com, never on a look-alike or under login.example.com', () => {
  assert.equal(m.rpIdAllowed('example.com', m.TAKEN_OVER), true);
  assert.equal(m.rpIdAllowed('example.com', 'https://example-login.com'), false);
  assert.equal(m.rpIdAllowed('login.example.com', m.TAKEN_OVER), false);
});

test('one phished sign-in passes every check but the origin, and only the fixed list refuses it', () => {
  assert.deepEqual(m.onePhished(m.BROKEN).problems, []);
  assert.deepEqual(m.onePhished(m.FIXED).problems, ['origin not accepted']);
  const shop = m.model(m.ORIGIN_CHECKS[2]).hosts.get('https://shop.example.com');
  assert.deepEqual(shop, { n: 49, refused: 49 });
});
