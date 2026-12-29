import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-link-preview-that-looked-inward.js');

const page = readFileSync(new URL('../../src/cases/the-link-preview-that-looked-inward/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .map((m) => m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);
const broken = await load(blocks[0]);
const fixed = await load(`${blocks[1]}\n${blocks[2]}`);

async function serve(t, host, handler) {
  const server = http.createServer(handler);
  await new Promise((resolve) => server.listen(0, host, resolve));
  t.after(() => server.close());
  return server.address().port;
}
// An "inside" server on ::1, and a page on 127.0.0.1 that stands in for a public site.
async function world(t) {
  const inside = await serve(t, '::1', (req, res) => res.end('<title>Admin</title>'));
  const site = await serve(t, '127.0.0.1', (req, res) => {
    const to = { '/redirect': `http://[::1]:${inside}/`, '/by-name': `http://localhost:${inside}/`, '/loop': '/loop' }[req.url];
    if (to) res.writeHead(302, { location: to }).end();
    else res.end('<title>How to brew tea</title>');
  });
  return { inside, site: `http://127.0.0.1:${site}` };
}
const testRule = (address) => address !== '127.0.0.1' && fixed.refused(address);

test('the demo leaks only without the check', () => {
  for (const link of ['article', 'inside', 'redirect']) assert.equal(play({ checked: true, link }).leaked, false);
  assert.equal(play({ checked: false, link: 'article' }).leaked, false);
  assert.equal(play({ checked: false, link: 'redirect' }).leaked, true);
});

test('the unchecked preview follows a redirect inside', async (t) => {
  const { site } = await world(t);
  assert.equal((await broken.preview(`${site}/redirect`)).title, 'Admin');
});

test('which addresses are refused', () => {
  for (const address of ['127.0.0.1', '10.0.0.5', '169.254.169.254', '192.168.1.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '2002:a00:1::'])
    assert.equal(fixed.refused(address), true, address);
  for (const address of ['93.184.216.34', '2606:4700:4700::1111']) assert.equal(fixed.refused(address), false, address);
});

test('the checked preview refuses inside addresses however they are written', async (t) => {
  const { inside } = await world(t);
  for (const url of [`http://[::1]:${inside}/`, `http://2130706433:${inside}/`, `http://127.1:${inside}/`, `http://localhost:${inside}/`])
    await assert.rejects(fixed.preview(url), /refused/, url);
  await assert.rejects(fixed.preview('file:///etc/hosts'), /not a web address/);
});

test('each hop is checked, and public pages still work', async (t) => {
  const { site } = await world(t);
  assert.equal((await fixed.preview(`${site}/article`, testRule)).title, 'How to brew tea');
  await assert.rejects(fixed.preview(`${site}/redirect`, testRule), /refused ::1/);
  await assert.rejects(fixed.preview(`${site}/by-name`, testRule), /refused ::1/);
  await assert.rejects(fixed.preview(`${site}/loop`, testRule), /too many redirects/);
});

test('node runs no lookup for an IP literal', async (t) => {
  const { site } = await world(t);
  let calls = 0;
  await new Promise((resolve, reject) => {
    http.get(`${site}/article`, { agent: false, lookup: () => { calls += 1; } }, (res) => res.resume().on('end', resolve)).on('error', reject);
  });
  assert.equal(calls, 0);
});

test('a reply that asks to switch protocols is an error, not a hang', async (t) => {
  const odd = await serve(t, '127.0.0.1', (req) => {
    req.socket.end('HTTP/1.1 101 Switching Protocols\r\nUpgrade: x\r\nConnection: Upgrade\r\n\r\n');
  });
  await assert.rejects(fixed.preview(`http://127.0.0.1:${odd}/`, testRule), /upgrade/);
});
