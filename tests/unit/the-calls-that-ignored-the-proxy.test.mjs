import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import https from 'node:https';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-calls-that-ignored-the-proxy.js');

const page = readFileSync(new URL('../../src/cases/the-calls-that-ignored-the-proxy/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

test('the demo: each call needs its own route', () => {
  assert.equal(play({ used: false }).failed, 1);
  assert.equal(play({ used: true }).failed, 0);
  assert.equal(play({ used: true, excluded: false }).failed, 1);
});

// A network where the outside name resolves nowhere and only the proxy reaches it.
async function network(t) {
  const dir = mkdtempSync(join(tmpdir(), 'proxy-case-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=rates', '-addext', 'subjectAltName=DNS:rates.example.test', '-keyout', 'key.pem', '-out', 'cert.pem'], { cwd: dir, stdio: 'pipe' });
  const api = https.createServer({ key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) }, (req, res) => res.end('{"eur":1}'));
  const seen = [];
  const sockets = new Set();
  const proxy = http.createServer();
  proxy.on('connect', (req, client) => {
    seen.push(req.url);
    const upstream = net.connect(api.address().port, '127.0.0.1', () => {
      client.write('HTTP/1.1 200 Connection established\r\n\r\n');
      upstream.pipe(client).pipe(upstream);
    });
    for (const socket of [client, upstream]) {
      sockets.add(socket);
      socket.on('error', () => {});
    }
  });
  await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    for (const socket of sockets) socket.destroy();
    api.close();
    proxy.close();
  });
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy/i.test(name)));
  const env = { ...clean, HTTPS_PROXY: `http://127.0.0.1:${proxy.address().port}`, NODE_EXTRA_CA_CERTS: join(dir, 'cert.pem') };
  return { env, seen };
}

const script = (code) => `${code.replace('export ', '')}
getRates('https://rates.example.test/').then((rates) => process.stdout.write(JSON.stringify(rates))).catch((e) => process.stdout.write(e.cause?.code || e.message));`;
const run = async (env) => (await promisify(execFile)(process.execPath, ['-e', script(blocks[0])], { env, timeout: 20000 })).stdout;

test('the call on the page ignores the variable until Node is told to use it', async (t) => {
  const { env, seen } = await network(t);
  assert.equal(await run(env), 'ENOTFOUND');
  assert.deepEqual(seen, []);
  assert.equal(await run({ ...env, NODE_USE_ENV_PROXY: '1' }), '{"eur":1}');
  assert.deepEqual(seen, ['rates.example.test:443']);
  // a host listed in NO_PROXY goes direct again
  assert.equal(await run({ ...env, NODE_USE_ENV_PROXY: '1', NO_PROXY: '.example.test' }), 'ENOTFOUND');
  assert.equal(seen.length, 1);
});

test('the startup warning fires only for a proxy that will be ignored', async () => {
  const { proxyIgnored } = await load(blocks[2]);
  assert.equal(proxyIgnored({ HTTPS_PROXY: 'http://p:1' }, []), true);
  assert.equal(proxyIgnored({ https_proxy: 'http://p:1' }, []), true);
  assert.equal(proxyIgnored({ HTTPS_PROXY: 'http://p:1', NODE_USE_ENV_PROXY: '1' }, []), false);
  assert.equal(proxyIgnored({ HTTPS_PROXY: 'http://p:1' }, ['--use-env-proxy']), false);
  assert.equal(proxyIgnored({ HTTPS_PROXY: 'http://p:1', NODE_OPTIONS: '--use-env-proxy' }, []), false);
  assert.equal(proxyIgnored({}, []), false);
});

test('the limits the page names: own agents, ALL_PROXY, ranges and the lower case list', async (t) => {
  const proxy = http.createServer((req, res) => res.end('via proxy'));
  await new Promise((resolve) => proxy.listen(0, '127.0.0.1', resolve));
  t.after(() => proxy.close());
  const at = `http://127.0.0.1:${proxy.address().port}`;
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy|NODE_OPTIONS/i.test(name)));
  const get = async (env, options = '{}', host = 'orders.example.test') => {
    const code = `const http = require('node:http'); const req = http.get('http://${host}:9/', { timeout: 1500, ...${options} }, (res) => res.pipe(process.stdout)); req.on('timeout', () => { process.stdout.write('direct'); req.destroy(); }); req.on('error', (e) => { if (e.code === 'ENOTFOUND') process.stdout.write('direct'); });`;
    return (await promisify(execFile)(process.execPath, ['-e', code], { env: { ...clean, ...env }, timeout: 20000 })).stdout;
  };
  const on = { HTTP_PROXY: at, NODE_USE_ENV_PROXY: '1' };
  assert.equal(await get(on), 'via proxy');
  assert.equal(await get(on, '{ agent: new http.Agent() }'), 'direct');
  assert.equal(await get(on, '{ agent: new http.Agent({ proxyEnv: process.env }) }'), 'via proxy');
  assert.equal(await get({ ALL_PROXY: at, NODE_USE_ENV_PROXY: '1' }), 'direct');
  assert.equal(await get({ ...on, NO_PROXY: '10.99.0.1-10.99.0.9' }, '{}', '10.99.0.1'), 'direct');
  assert.equal(await get({ ...on, NO_PROXY: '10.99.0.0/16' }, '{}', '10.99.0.1'), 'via proxy');
  assert.equal(await get({ ...on, no_proxy: 'other.test', NO_PROXY: '.example.test' }), 'via proxy');
});
