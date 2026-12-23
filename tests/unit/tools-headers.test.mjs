import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { explainHeaders, readHeaders, parsePolicies, explainCsp, parseCookie, parseStructured, buildStrictCsp, sha256, ORDER, SOURCES } from '../../src/assets/js/tools/headers.mjs';

const ids = (text) => explainHeaders(text).findings.map((f) => f.id);
const finding = (text, id) => explainHeaders(text).findings.find((f) => f.id === id);
const GOOD = [
  'HTTP/2 200',
  "content-security-policy: script-src 'nonce-rAnd0mRAND0mrand0mRAnd0m' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
  'strict-transport-security: max-age=63072000; includeSubDomains; preload',
  'x-content-type-options: nosniff',
  'referrer-policy: strict-origin-when-cross-origin',
  'permissions-policy: camera=(), geolocation=(self "https://maps.example")',
  'cross-origin-opener-policy: same-origin',
  'set-cookie: __Host-sid=abc; Secure; HttpOnly; SameSite=Lax; Path=/',
].join('\n');

test('the sample: every planted fault is found, and only those', () => {
  const r = explainHeaders(readFileSync(new URL('../fixtures/tools/headers/weak-site.txt', import.meta.url), 'utf8'));
  assert.equal(r.status, 200);
  assert.deepEqual(r.earlier, [301]);
  assert.deepEqual(r.findings.map((f) => f.id), ['csp-unsafe-inline', 'csp-broad', 'csp-base', 'framing', 'hsts-subdomains', 'cookie-secure', 'cookie-prefix', 'cookie-httponly', 'cookie-samesite', 'cookie-domain', 'nosniff', 'referrer', 'permissions-ignored', 'coop']);
});

test('a strict, complete set of headers leaves only the strict-dynamic note', () => {
  assert.deepEqual(ids(GOOD), ['csp-strict-dynamic']);
  const r = explainHeaders(GOOD);
  assert.ok(r.notes.some((n) => n.header === 'Strict-Transport-Security' && /2 years, subdomains included, preload requested/.test(n.text)));
});

test('every finding is in ORDER and links at least one primary source', () => {
  const hosts = /^https:\/\/(w3c\.github\.io|web\.dev|www\.rfc-editor\.org|hstspreload\.org|httpwg\.org|fetch\.spec\.whatwg\.org|html\.spec\.whatwg\.org|developer\.mozilla\.org|github\.com\/mozilla-firefox)\//;
  for (const s of Object.values(SOURCES)) assert.match(s.url, hosts, s.label);
  const all = explainHeaders('x-test: 1').findings.concat(explainHeaders(readFileSync(new URL('../fixtures/tools/headers/weak-site.txt', import.meta.url), 'utf8')).findings);
  for (const f of all) {
    assert.ok(ORDER.includes(f.id), f.id);
    assert.ok(f.sources.length && f.sources.every(Boolean), f.id);
    assert.ok(f.title && f.why && f.fix, f.id);
  }
});

test('input: curl -IL keeps the last response, curl -v keeps only < lines', () => {
  const r = readHeaders('HTTP/1.1 301 Moved Permanently\r\nLocation: https://a.example/\r\n\r\nHTTP/2 200 \r\ncontent-type: text/html\r\n');
  assert.equal(r.status, 200);
  assert.deepEqual(r.earlier, [301]);
  assert.deepEqual(r.headers, [{ name: 'content-type', value: 'text/html' }]);
  const v = readHeaders('* Connected\n> GET / HTTP/2\n> accept: */*\n< HTTP/2 200\n< x-frame-options: DENY\n<\n* done');
  assert.deepEqual(v.headers, [{ name: 'x-frame-options', value: 'DENY' }]);
});

test('input: DevTools copies, with a value on the line after its name', () => {
  const chrome = readHeaders('Response Headers\ncontent-type\ntext/html\nlocation\nhttps://a.example/x\nx-frame-options\nDENY\nRequest Headers\naccept\n*/*');
  assert.deepEqual(chrome.headers.map((h) => h.name), ['content-type', 'location', 'x-frame-options']);
  assert.equal(chrome.headers[1].value, 'https://a.example/x');
  const colon = readHeaders(':status: 204\ncontent-security-policy:\ndefault-src \'self\'');
  assert.equal(colon.status, 204);
  assert.deepEqual(colon.headers, [{ name: 'content-security-policy', value: "default-src 'self'" }]);
});

test('input: JSON from a HAR entry, a Firefox copy or a plain object', () => {
  const har = readHeaders(JSON.stringify({ response: { status: 200, headers: [{ name: 'x-content-type-options', value: 'nosniff' }] } }));
  assert.equal(har.status, 200);
  assert.equal(har.headers[0].value, 'nosniff');
  const ff = readHeaders(JSON.stringify({ 'Request headers (1 kB)': { headers: [{ name: 'accept', value: '*/*' }] }, 'Response headers (2 kB)': { headers: [{ name: 'server', value: 'x' }] } }));
  assert.deepEqual(ff.headers, [{ name: 'server', value: 'x' }]);
  const obj = readHeaders('{"set-cookie": ["a=1", "b=2"], "vary": "accept"}');
  assert.equal(obj.headers.length, 3);
  assert.throws(() => readHeaders('{"a": {"b": 1}}'), /no headers in it/);
});

test('input: folded lines join, indentation is ignored, junk is rejected', () => {
  const f = readHeaders('content-security-policy: default-src \'self\';\n  img-src *\nx: 1');
  assert.equal(f.headers[0].value, "default-src 'self'; img-src *");
  assert.equal(f.folded, 1);
  const indented = readHeaders('    HTTP/2 200\n    a: 1\n    b: 2');
  assert.deepEqual(indented.headers.map((h) => h.name), ['a', 'b']);
  assert.throws(() => readHeaders('   '), /Paste the response headers/);
  assert.throws(() => readHeaders('just some words\nand more words'), /No headers found/);
});

test('CSP: each header and each comma is its own policy, and all of them apply', () => {
  const p = parsePolicies("script-src 'unsafe-inline', script-src 'nonce-abc'", 'enforce');
  assert.equal(p.length, 2);
  assert.equal(explainCsp(p).together.inline, 'blocked');
  const two = "content-security-policy: script-src 'self' 'unsafe-inline' https:; object-src 'none'; base-uri 'none'\ncontent-security-policy: script-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA==' 'strict-dynamic'";
  const got = ids(two);
  assert.ok(!got.includes('csp-unsafe-inline') && !got.includes('csp-broad') && !got.includes('csp-object'), got.join());
});

test('CSP: unsafe-inline counts only without a nonce, hash or strict-dynamic', () => {
  assert.ok(ids("content-security-policy: default-src 'self' 'unsafe-inline'").includes('csp-unsafe-inline'));
  assert.ok(!ids("content-security-policy: script-src 'unsafe-inline' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='").includes('csp-unsafe-inline'));
  assert.ok(ids("content-security-policy: img-src 'self'").includes('csp-no-script-limit'));
  assert.ok(ids("content-security-policy: script-src-elem 'self'; script-src 'unsafe-inline'").every((id) => id !== 'csp-unsafe-inline'));
});

test('CSP: eval, wildcards, object-src, base-uri and the fallback list', () => {
  assert.ok(ids("content-security-policy: script-src 'self' 'unsafe-eval'").includes('csp-unsafe-eval'));
  assert.ok(!ids("content-security-policy: script-src 'self' 'wasm-unsafe-eval'").includes('csp-unsafe-eval'));
  assert.deepEqual(finding("content-security-policy: script-src * data: https://*.cdn.example", 'csp-broad').items, ['*', 'data:', 'https://*.cdn.example']);
  assert.ok(!ids("content-security-policy: script-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA==' 'strict-dynamic' https:").includes('csp-broad'));
  assert.equal(finding("content-security-policy: default-src 'none'; base-uri 'self'", 'csp-object'), undefined);
  assert.equal(finding("content-security-policy: default-src 'self'", 'csp-object').level, 'check');
  assert.ok(ids("content-security-policy: default-src 'none'").includes('csp-base'));
});

test('CSP: report-only blocks nothing, and its frame-ancestors does not protect', () => {
  const r = ids("content-security-policy-report-only: default-src 'self'; frame-ancestors 'none'");
  assert.ok(r.includes('csp-report-only') && r.includes('framing'));
  assert.match(finding("content-security-policy-report-only: frame-ancestors 'none'", 'framing').why, /only in a report-only policy/);
});

test('CSP: short nonces, bare keywords, strict-dynamic alone, unknown and repeated directives', () => {
  assert.deepEqual(finding("content-security-policy: script-src 'nonce-abc123'", 'csp-nonce-short').items, ["'nonce-abc123'"]);
  assert.equal(finding("content-security-policy: script-src 'nonce-AAAAAAAAAAAAAAAAAAAAAA=='", 'csp-nonce-short'), undefined);
  assert.deepEqual(finding('content-security-policy: script-src self none', 'csp-unquoted').items, ['self', 'none']);
  assert.ok(ids("content-security-policy: script-src 'self' 'strict-dynamic'").includes('csp-strict-dynamic-alone'));
  assert.deepEqual(finding("content-security-policy: script-src 'self'; block-all-mixed-content; scirpt-src x; script-src 'none'", 'csp-unknown').items, ['block-all-mixed-content', 'scirpt-src', 'script-src']);
});

test('framing: X-Frame-Options follows the HTML algorithm', () => {
  const none = "content-security-policy: script-src 'self'; object-src 'none'; base-uri 'none'";
  assert.ok(ids(`${none}\nx-frame-options: ALLOW-FROM https://a.example`).includes('framing'));
  assert.ok(!ids(`${none}\nx-frame-options: SAMEORIGIN`).includes('framing'));
  assert.ok(!ids(`${none}\nx-frame-options: deny\nx-frame-options: DENY`).includes('framing'));
  assert.ok(!ids(`${none}\nx-frame-options: deny, sameorigin`).includes('framing'));
  const ignored = explainHeaders(`${none}; frame-ancestors *\nx-frame-options: DENY`);
  assert.ok(ignored.findings.some((f) => f.id === 'framing-broad'));
  assert.ok(ignored.notes.some((n) => n.header === 'X-Frame-Options' && n.state === 'ignored'));
});

test('HSTS: required max-age, first header only, zero, repeats and preload rules', () => {
  assert.ok(ids('x: 1').includes('hsts-missing'));
  assert.match(finding('strict-transport-security: includeSubDomains', 'hsts-ignored').why, /no max-age/);
  assert.match(finding('strict-transport-security: max-age=1; max-age=2', 'hsts-ignored').why, /appears twice/);
  assert.ok(ids('strict-transport-security: max-age=0').includes('hsts-zero'));
  assert.ok(ids('strict-transport-security: max-age=31536000\nstrict-transport-security: max-age=0').includes('hsts-subdomains'));
  assert.ok(ids('strict-transport-security: max-age=86400; includeSubDomains; preload').includes('hsts-preload'));
  assert.ok(ids('strict-transport-security: "max-age"=31536000; includeSubDomains').includes('hsts-ignored'));
  assert.ok(!ids('strict-transport-security: max-age="31536000"; includeSubDomains; unknown').some((id) => id.startsWith('hsts')));
});

test('cookies: values never come back, and each attribute rule holds', () => {
  const r = explainHeaders('set-cookie: sid=TOPSECRET; Path=/\nset-cookie: theme=dark; Secure; HttpOnly; SameSite=Lax');
  assert.ok(!JSON.stringify(r).includes('TOPSECRET'));
  assert.deepEqual(r.findings.find((f) => f.id === 'cookie-secure').items, ['sid']);
  assert.equal(r.findings.find((f) => f.id === 'cookie-httponly').level, 'fix');
  assert.deepEqual(finding('set-cookie: x=1; SameSite=None', 'cookie-samesite-none').items, ['x']);
  assert.deepEqual(finding('set-cookie: y=1; Secure; HttpOnly; SameSite=Loose', 'cookie-samesite').items, ['y']);
  assert.deepEqual(finding('set-cookie: __HOST-a=1; Secure; Domain=a.example; Path=/', 'cookie-prefix').items, ['__HOST-a sets Domain']);
  assert.deepEqual(finding('set-cookie: __Secure-b=1; HttpOnly; SameSite=Lax', 'cookie-prefix').items, ['__Secure-b has no Secure']);
  assert.equal(ids('set-cookie: gone=; Max-Age=0').filter((id) => id.startsWith('cookie')).length, 0);
  assert.equal(parseCookie('a=1\x01; Secure').ignored, 'it contains a control character');
  assert.equal(parseCookie('a=1; Domain=.Example.com').domain, 'Example.com');
});

test('nosniff, Referrer-Policy and Permissions-Policy parse as their specs say', () => {
  assert.ok(!ids('x-content-type-options: NoSniff, other').includes('nosniff'));
  assert.ok(ids('x-content-type-options: other, nosniff').includes('nosniff'));
  assert.match(finding('referrer-policy: no-referrer, unsafe-url', 'referrer').title, /unsafe-url/);
  assert.equal(finding('referrer-policy: unsafe-url, made-up', 'referrer').title, 'Referrer-Policy: unsafe-url sends too much');
  assert.match(finding('referrer-policy: nope', 'referrer').why, /strict-origin-when-cross-origin/);
  assert.ok(!ids('referrer-policy: strict-origin').includes('referrer'));
  assert.match(finding("permissions-policy: camera 'none'; microphone 'none'", 'permissions-ignored').why, /Feature-Policy/);
  assert.ok(!ids('permissions-policy: geolocation=self, fullscreen=*, camera=()').includes('permissions-ignored'));
  assert.ok(ids('permissions-policy: Camera=()').includes('permissions-ignored'));
  const dict = parseStructured('a=(self "https://x.example"), b=?0, c', 'dictionary');
  assert.deepEqual(dict.get('a').items.map((i) => i.value), ['self', 'https://x.example']);
  assert.equal(dict.get('c').value, true);
  assert.throws(() => parseStructured('a=(), ', 'dictionary'), /ends with a comma/);
});

test('COOP, COEP and CORP: one token only, and isolation needs both', () => {
  assert.ok(ids('cross-origin-opener-policy: same-origin, same-origin').includes('coop'));
  assert.ok(!ids('cross-origin-opener-policy: same-origin-allow-popups').includes('coop'));
  const half = explainHeaders('cross-origin-embedder-policy: credentialless');
  assert.match(half.findings.find((f) => f.id === 'isolation').title, /Half/);
  const both = explainHeaders('cross-origin-opener-policy: same-origin\ncross-origin-embedder-policy: require-corp; report-to="e"');
  assert.ok(!both.findings.some((f) => f.id === 'isolation'));
  assert.ok(both.notes.some((n) => n.header === 'Cross-origin isolation' && n.state === 'on'));
  assert.ok(ids('cross-origin-embedder-policy: require-corp\ncross-origin-embedder-policy: require-corp').includes('isolation'));
  assert.ok(ids('cross-origin-resource-policy: Same-Origin').includes('corp-ignored'));
  assert.ok(ids('cross-origin-resource-policy: same-origin, same-origin').includes('corp-ignored'));
  assert.ok(!ids('cross-origin-resource-policy: same-site').includes('corp-ignored'));
});

test('the strict CSP builder writes the web.dev policies', () => {
  assert.equal(buildStrictCsp({}).value, "script-src 'nonce-{RANDOM}' 'strict-dynamic'; object-src 'none'; base-uri 'none';");
  assert.equal(buildStrictCsp({ mode: 'hash' }).value, "script-src 'sha256-{HASHED_INLINE_SCRIPT}' 'strict-dynamic'; object-src 'none'; base-uri 'none';");
  assert.equal(buildStrictCsp({ fallbacks: true }).value, "script-src 'nonce-{RANDOM}' 'strict-dynamic' https: 'unsafe-inline'; object-src 'none'; base-uri 'none';");
  assert.equal(buildStrictCsp({ strictDynamic: false, fallbacks: true }).value, "script-src 'nonce-{RANDOM}'; object-src 'none'; base-uri 'none';");
  assert.equal(buildStrictCsp({ reportOnly: true }).name, 'Content-Security-Policy-Report-Only');
  const built = buildStrictCsp({ mode: 'hash', hashes: ['a', 'b'] });
  assert.ok(built.value.startsWith("script-src 'sha256-a' 'sha256-b' 'strict-dynamic';"));
  assert.deepEqual(ids(`content-security-policy: ${buildStrictCsp({}).value.replace('{RANDOM}', 'rAnd0mRAND0mrand0mRAnd0m')}; frame-ancestors 'self'`).filter((id) => id.startsWith('csp')), ['csp-strict-dynamic']);
});

test('sha256 matches node:crypto, base64 encoded', async () => {
  const text = "alert('Hello, world.');";
  assert.equal(await sha256(text), createHash('sha256').update(text).digest('base64'));
  assert.equal(await sha256(''), '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=');
});

test('worst cases: a huge paste, emoji and long names do not throw', () => {
  const many = Array.from({ length: 400 }, (_, i) => `set-cookie: ${'名'.repeat(3)}${i}🍪=v; Path=/`).join('\n');
  const r = explainHeaders(`content-security-policy: script-src ${'https://very-long-subdomain-name.example '.repeat(300)}\n${many}`);
  assert.equal(r.findings.find((f) => f.id === 'cookie-secure').items.length, 400);
  assert.ok(r.headerCount === 401);
});
