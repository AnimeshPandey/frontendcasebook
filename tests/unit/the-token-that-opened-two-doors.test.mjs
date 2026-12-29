import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-token-that-opened-two-doors.js');

const page = readFileSync(new URL('../../src/cases/the-token-that-opened-two-doors/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .map((m) => m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);
const { read } = await load(blocks[0]);
const { accept } = await load(blocks[1]);

const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const NOW = Math.floor(Date.now() / 1000);
const EXPECT = { issuer: 'https://id.example', audience: 'billing', now: NOW };

function token(claims = {}, header = {}, key = privateKey) {
  const body = `${encode({ alg: 'EdDSA', typ: 'at+jwt', ...header })}.${encode({ iss: EXPECT.issuer, aud: 'billing', sub: 'u1', exp: NOW + 600, ...claims })}`;
  return `${body}.${sign(null, Buffer.from(body), key).toString('base64url')}`;
}

test('the demo lets the wrong token in only without the check', () => {
  assert.equal(play({ checked: false, token: 'newsletter' }).wrong, true);
  assert.equal(play({ checked: true, token: 'newsletter' }).letIn, false);
  assert.equal(play({ checked: true, token: 'billing' }).letIn, true);
  for (const checked of [true, false]) assert.equal(play({ checked, token: 'old' }).letIn, false);
});

test('signature and expiry alone accept a token for another service', () => {
  assert.equal(read(token({ aud: 'newsletter' }), publicKey).aud, 'newsletter');
  assert.throws(() => read(token({ exp: NOW - 1 }), publicKey), /expired/);
});

test('the full check accepts its own tokens, with one audience or several', () => {
  assert.equal(accept(token(), publicKey, EXPECT).sub, 'u1');
  assert.equal(accept(token({ aud: ['orders', 'billing'] }), publicKey, EXPECT).sub, 'u1');
  assert.equal(accept(token({}, { typ: 'application/at+jwt' }), publicKey, EXPECT).sub, 'u1');
});

test('it refuses every other kind of token', () => {
  const other = generateKeyPairSync('ed25519').privateKey;
  const [head, , signature] = token().split('.');
  for (const [name, value, error] of [
    ['another audience', token({ aud: 'newsletter' }), /another service/],
    ['no audience', token({ aud: undefined }), /another service/],
    ['a longer name', token({ aud: 'billing-test' }), /another service/],
    ['another issuer', token({ iss: 'https://id.example.evil' }), /issuer/],
    ['expired', token({ exp: NOW - 1 }), /expired/],
    ['no expiry', token({ exp: undefined }), /expired/],
    ['an ID token', token({}, { typ: 'JWT' }), /access token/],
    ['unsigned', token({}, { alg: 'none' }), /algorithm/],
    ['another key', token({}, {}, other), /signature/],
    ['a changed payload', `${head}.${encode({ aud: 'billing' })}.${signature}`, /signature/],
    ['two parts', `${head}.${signature}`, /not a signed token/],
    ['junk after the signature', `${token()}!!`, /not a signed token/],
    ['expiry as text', token({ exp: '4000000000' }), /expired/],
    ['not valid yet', token({ nbf: NOW + 60 }), /not yet valid/],
    ['a critical header', token({}, { crit: ['x'] }), /critical/],
  ]) assert.throws(() => accept(value, publicKey, EXPECT), error, name);
});

test('it refuses to run without being told what to expect', () => {
  for (const missing of ['issuer', 'audience']) {
    assert.throws(() => accept(token({ aud: undefined }), publicKey, { ...EXPECT, [missing]: undefined }), /set the expected/);
  }
});
