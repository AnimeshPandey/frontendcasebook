import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwt, curlToFetch, diffJson, jsonToTs } from '../../src/assets/js/tools/convert.mjs';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (h, p, sig = 'c2ln') => `${b64(h)}.${b64(p)}.${sig}`;

test('a JWT decodes, with its times as dates, and decoding is said not to be verifying', () => {
  const r = decodeJwt(`Bearer ${jwt({ alg: 'HS256', typ: 'JWT' }, { sub: 'u1', name: 'Zoë', iat: 1766500000, exp: 1766503600 })}`, 1766501000 * 1000);
  assert.deepEqual(r.header, { alg: 'HS256', typ: 'JWT' });
  assert.equal(r.payload.name, 'Zoë');
  assert.deepEqual(r.times.map((t) => [t.claim, t.iso]), [['iat', '2025-12-23T14:26:40.000Z'], ['exp', '2025-12-23T15:26:40.000Z']]);
  assert.deepEqual(r.findings.map((f) => f.id), ['storage']);
});

test('alg none, an expired token, a missing exp and an empty signature are flagged', () => {
  const r = decodeJwt(jwt({ alg: 'none' }, { sub: 'x' }, ''), 0);
  assert.deepEqual(r.findings.map((f) => f.id), ['alg-none', 'no-exp', 'storage']);
  assert.deepEqual(decodeJwt(jwt({ alg: 'RS256' }, { exp: 10 }), 20000).findings.map((f) => f.id), ['expired', 'storage']);
});

test('things that are not JWTs get plain reasons', () => {
  assert.throws(() => decodeJwt('abc'), /three parts/);
  assert.throws(() => decodeJwt('a.b.c.d.e'), /encrypted/);
  assert.throws(() => decodeJwt('!!!.e30.x'), /header is not/);
});

test('a Chrome "Copy as cURL" command becomes fetch, without the headers the browser sets itself', () => {
  const cmd = `curl 'https://api.example.com/v1/items?page=2' \\
  -H 'accept: application/json' \\
  -H 'authorization: Bearer abc' \\
  -H 'content-type: application/json' \\
  -H 'cookie: sid=1; theme=dark' \\
  -H 'sec-fetch-mode: cors' \\
  -H 'user-agent: Mozilla/5.0' \\
  -H 'referer: https://app.example.com/' \\
  --data-raw $'{"name":"it\\'s","n":1}' \\
  --compressed`;
  const r = curlToFetch(cmd);
  assert.equal(r.code, `const response = await fetch("https://api.example.com/v1/items?page=2", {
  method: "POST",
  headers: {
    "accept": "application/json",
    "authorization": "Bearer abc",
    "content-type": "application/json",
    "user-agent": "Mozilla/5.0"
  },
  body: JSON.stringify({
    "name": "it's",
    "n": 1
  }),
  referrer: "https://app.example.com/",
  credentials: "include"
});`);
  assert.deepEqual(r.findings.map((f) => f.id), ['dropped', 'cookie', 'credential', 'preflight']);
  assert.match(r.findings[0].text, /cookie, sec-fetch-mode, referer/);
  assert.match(r.findings[3].text, /authorization, content-type: application\/json, user-agent/);
  assert.deepEqual(r.ignored, ['--compressed']);
});

test('-u, -d, -G, -X, --json, -F and double quotes each map to fetch', () => {
  assert.match(curlToFetch(`curl -u ana:s3cret https://x.test/`).code, /"authorization": "Basic YW5hOnMzY3JldA=="/);
  const form = curlToFetch(`curl https://x.test/ -d a=1 -d "b=two words"`);
  assert.match(form.code, /body: "a=1&b=two words"/);
  assert.match(form.code, /"content-type": "application\/x-www-form-urlencoded"/);
  assert.match(curlToFetch(`curl -G https://x.test/s -d q=cats`).code, /fetch\("https:\/\/x.test\/s\?q=cats"\)/);
  assert.match(curlToFetch(`curl -X DELETE https://x.test/1`).code, /method: "DELETE"/);
  assert.match(curlToFetch(`curl --json '{"a":1}' https://x.test/`).code, /"accept": "application\/json"/);
  const multi = curlToFetch(`curl -F name=Ana -F photo=@me.jpg https://x.test/up`);
  assert.match(multi.code, /const body = new FormData\(\);\nbody.append\("name", "Ana"\);/);
  assert.deepEqual(multi.findings.map((f) => f.id), ['file']);
  assert.deepEqual(curlToFetch('curl https://x.test/').findings, []);
});

test('a curl command copied for Windows cmd, or no URL, gets a plain reason', () => {
  assert.throws(() => curlToFetch('curl ^"https://x.test/^"'), /bash/);
  assert.throws(() => curlToFetch('curl -H "a: b"'), /no address/);
  assert.throws(() => curlToFetch('wget https://x'), /starts with curl/);
});

test('JSON diff lists added, removed, changed and retyped paths', () => {
  const a = { user: { name: 'Ana', tags: ['a', 'b'], age: 30 }, 'odd key': 1, list: [1, 2] };
  const b = { user: { name: 'Ana B', tags: ['a'], age: '30', email: 'a@x.test' }, list: [1, 2, 3] };
  assert.deepEqual(diffJson(a, b).map((d) => [d.kind, d.path]), [
    ['changed', '$.user.name'], ['removed', '$.user.tags[1]'], ['type', '$.user.age'], ['added', '$.user.email'], ['removed', '$["odd key"]'], ['added', '$.list[2]'],
  ]);
  assert.deepEqual(diffJson({ a: [1] }, { a: [1] }), []);
});

test('JSON to TypeScript merges array items, marks missing keys optional and nulls as unions', () => {
  const ts = jsonToTs({ id: 1, name: 'x', 'first-name': 'y', items: [{ sku: 'a', qty: 1 }, { sku: 'b', note: null }], tags: [], mixed: [1, 'a'], owner: null }, 'Order');
  assert.equal(ts, `export interface Order {
  id: number;
  name: string;
  "first-name": string;
  items: Item[];
  tags: unknown[];
  mixed: (number | string)[];
  owner: null;
}

export interface Item {
  sku: string;
  qty?: number;
  note?: null;
}
`);
  assert.equal(jsonToTs([{ a: 1 }, { a: null }], 'Rows'), 'export type Rows = Row[];\n\nexport interface Row {\n  a: number | null;\n}\n');
  assert.equal(jsonToTs('hi', 'X'), 'export type X = string;\n');
});

import { toJsx, cleanSvg, serializeSvg } from '../../src/assets/js/tools/convert.mjs';

const el = (name, attrs = {}, ...children) => ({ type: 'element', name, attrs: Object.entries(attrs), children: children.map((c) => (typeof c === 'string' ? { type: 'text', data: c } : c)) });
const comment = (data) => ({ type: 'comment', data });

test('HTML to JSX renames attributes, turns style into an object, self-closes void elements and wraps several roots', () => {
  const r = toJsx([
    el('label', { for: 'e', class: 'f' }, 'Email'),
    { type: 'text', data: '\n' },
    el('input', { id: 'e', type: 'email', value: 'a', disabled: '', tabindex: '0', style: 'margin-top: 4px; --gap: 2px; -webkit-line-clamp: 2', onclick: 'go()' }),
    el('br'),
    comment(' c '),
    el('p', {}, '{x} < y & z &copy;'),
  ]);
  assert.equal(r.code, `<>
  <label htmlFor="e" className="f">Email</label>
  <input id="e" type="email" defaultValue="a" disabled tabIndex="0" style={{ marginTop: "4px", "--gap": "2px", WebkitLineClamp: "2" }} />
  <br />
  {/* c */}
  <p>{"{"}x{"}"} {"<"} y & z {"&"}copy;</p>
</>`);
  assert.deepEqual(r.findings.map((f) => f.id), ['default-value', 'inline-handler']);
  assert.match(r.findings[1].text, /onclick="go\(\)" on <input>/);
});

test('element-only children go on their own lines; mixed text stays inline so spaces survive', () => {
  assert.equal(toJsx([el('ul', {}, '\n  ', el('li', {}, 'a'), '\n  ', el('li', {}, el('b', {}, 'b'), ' c'), '\n')]).code, `<ul>
  <li>a</li>
  <li><b>b</b> c</li>
</ul>`);
});

test('SVG attributes become camelCase, pre keeps its whitespace, script is left out, and selected moves to the select', () => {
  const r = toJsx([
    el('svg', { viewBox: '0 0 24 24' }, el('path', { 'stroke-width': '2', 'fill-rule': 'evenodd', 'xlink:href': '#a', 'aria-hidden': 'true', title: 'say "hi"' })),
    el('pre', {}, 'a\n  b'),
    el('script', {}, 'track()'),
    el('select', { name: 's' }, el('option', { value: 'a' }, 'A'), el('option', { value: 'b', selected: '' }, 'B')),
  ]);
  assert.equal(r.code, `<>
  <svg viewBox="0 0 24 24">
    <path strokeWidth="2" fillRule="evenodd" xlinkHref="#a" aria-hidden="true" title={"say \\"hi\\""} />
  </svg>
  <pre>{"a\\n  b"}</pre>
  <select name="s" defaultValue="b">
    <option value="a">A</option>
    <option value="b">B</option>
  </select>
</>`);
  assert.deepEqual(r.findings.map((f) => f.id), ['script', 'default-value']);
});

test('the SVG cleaner removes editor leftovers and anything that can run script, and adds a viewBox', () => {
  const svg = el('svg', { xmlns: 'http://www.w3.org/2000/svg', 'xmlns:inkscape': 'http://www.inkscape.org/namespaces/inkscape', 'xmlns:sodipodi': 'http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd', width: '24', height: '24', version: '1.1', 'inkscape:version': '1.2', onload: 'alert(1)' },
    '\n  ', comment(' Generator: Sketch '), el('metadata', {}, 'x'), el('sodipodi:namedview'), el('defs'), el('script', {}, 'alert(1)'),
    el('a', { href: 'javascript:alert(1)' }, el('path', { d: 'M0 0h24v24H0z', 'data-name': 'Layer 1', style: 'fill:red' })),
    el('foreignObject', {}, el('div', {}, 'x')), '\n');
  const r = cleanSvg(svg);
  assert.equal(serializeSvg(r.tree), '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><a><path d="M0 0h24v24H0z" style="fill:red"/></a></svg>');
  assert.deepEqual(r.findings.map((f) => f.id), ['script', 'viewbox', 'no-name']);
  assert.match(r.findings[0].text, /onload, <script>, a javascript: link, <foreignObject>/);
  assert.deepEqual(r.removed, ['1 comment', '<metadata>', '<sodipodi:namedview>', 'an empty <defs>', 'editor attributes: xmlns:inkscape, xmlns:sodipodi, version, inkscape:version, data-name']);
});

test('an SVG with a title, or marked aria-hidden, has a name or needs none; text and attributes are escaped', () => {
  const titled = cleanSvg(el('svg', { viewBox: '0 0 1 1', role: 'img' }, el('title', {}, 'Close & <go>'), el('path', { d: 'M0', fill: 'a"b' })));
  assert.deepEqual(titled.findings, []);
  assert.equal(serializeSvg(titled.tree), '<svg viewBox="0 0 1 1" role="img"><title>Close &amp; &lt;go></title><path d="M0" fill="a&quot;b"/></svg>');
  assert.deepEqual(cleanSvg(el('svg', { viewBox: '0 0 1 1', 'aria-hidden': 'true' })).findings, []);
  assert.throws(() => cleanSvg(el('div')), /not an SVG/);
});
