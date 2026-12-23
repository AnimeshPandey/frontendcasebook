import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainHar, stripHar, ORDER } from '../../src/assets/js/tools/har.mjs';
import { size } from '../../src/assets/js/tools/shared.mjs';

const raw = readFileSync(new URL('../fixtures/tools/shop.har', import.meta.url), 'utf8');
const har = () => JSON.parse(raw);
const SECRETS = ['demo_key_7f3a', 'demo-session-value-9b2', 'demo-refresh-value-c41', 'demo-password-not-real', 'not-a-real-signature', 'eyJ'];

test('the real Playwright HAR: each fault found on the right request', () => {
  const r = explainHar(har());
  assert.equal(r.requests, 10);
  assert.equal(r.site, 'http://127.0.0.1:8795');
  const got = Object.fromEntries(r.findings.map((f) => [f.id, f.examples.map((e) => e.url.split('/').pop())]));
  assert.deepEqual(got, {
    sensitive: got.sensitive,
    'url-key': ['cart?api_key=demo_key_7f3a&currency=GBP', 'cart?api_key=demo_key_7f3a&currency=GBP'],
    'chunk-404': ['Checkout-8f2c1d.js'],
    cache: ['app-3f9c1a.js'],
    validators: ['app-3f9c1a.js', 'widget.js', 'boot.js'],
    uncompressed: ['app-3f9c1a.js'],
    'big-js': ['app-3f9c1a.js'],
    'third-party-js': ['widget.js'],
    duplicate: ['cart?api_key=demo_key_7f3a&currency=GBP'],
    slow: ['slow'],
  });
  assert.equal(got.sensitive.length, 10);
  assert.ok(r.findings.every((f) => ORDER.includes(f.id)));
});

test('the stripped copy holds none of the made-up secrets, and keeps every request', () => {
  for (const dropResponseBodies of [true, false]) {
    const { har: out, counts } = stripHar(har(), { dropResponseBodies });
    const text = JSON.stringify(out);
    for (const s of SECRETS) assert.ok(!text.includes(s), `${s} survived (dropResponseBodies ${dropResponseBodies})`);
    assert.equal(out.log.entries.length, 10);
    assert.ok(counts.cookie > 0 && counts.header > 0 && counts.query > 0 && counts.body > 0);
    const cart = out.log.entries[5].request;
    assert.equal(new URL(cart.url).searchParams.get('currency'), 'GBP');
    assert.equal(new URL(cart.url).searchParams.get('api_key'), '[redacted]');
    if (!dropResponseBodies) assert.ok(text.includes('shopper@example.com'), 'non-secret body fields stay');
  }
});

test('stripping leaves the original untouched', () => {
  const h = har();
  stripHar(h);
  assert.equal(JSON.stringify(h), JSON.stringify(JSON.parse(raw)));
});

test('a CORS preflight is found (entry copied from the sample and turned into OPTIONS)', () => {
  const h = har();
  const e = structuredClone(h.log.entries[5]);
  e.request.method = 'OPTIONS';
  e.request.headers.push({ name: 'Access-Control-Request-Method', value: 'GET' });
  h.log.entries.push(e);
  assert.equal(explainHar(h).findings.find((f) => f.id === 'preflight').count, 1);
});

test('a big 404 is not counted as a big script', () => {
  const h = har();
  h.log.entries[9].response._transferSize = 500 * 1024;
  assert.equal(explainHar(h).findings.find((f) => f.id === 'big-js').count, 1);
});

test('files that are not HAR get a plain reason', () => {
  assert.throws(() => explainHar({ lighthouseVersion: '13.9.0' }), /Lighthouse report/);
  assert.throws(() => explainHar({ log: {} }), /not a HAR file/);
  assert.throws(() => explainHar({ log: { entries: [] } }), /no requests in it/);
});

test('sizes read as words a person would say', () => {
  assert.deepEqual([0, 1, 2, 1023, 1024, 5 * 1024 * 1024, 123456789012, 61728394506000].map(size), ['0 bytes', '1 byte', '2 bytes', '1023 bytes', '1 KB', '5.0 MB', '115.0 GB', '57,489.0 GB']);
});
