import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-deploy-that-cut-requests-off.js');

const page = readFileSync(new URL('../../src/cases/the-deploy-that-cut-requests-off/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);

const dir = mkdtempSync(join(tmpdir(), 'drain-'));
writeFileSync(join(dir, 'drain.mjs'), blocks[1]);
writeFileSync(join(dir, 'server.mjs'), `import http from 'node:http';
import { drainOnSignal } from './drain.mjs';
const server = http.createServer((req, res) => {
  console.log('got');
  if (req.url !== '/stuck') setTimeout(() => res.end('done'), 300);
});
if (process.env.DELAY) drainOnSignal(server, { delay: Number(process.env.DELAY), limit: Number(process.env.LIMIT) });
server.listen(0, '127.0.0.1', () => console.log(server.address().port));
`);

async function start(t, env = {}) {
  const child = spawn(process.execPath, [join(dir, 'server.mjs')], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => child.kill('SIGKILL'));
  const exited = new Promise((resolve) => child.on('exit', (code, signal) => resolve({ code, signal })));
  let text = '';
  const seen = (pattern) => new Promise((resolve) => {
    const look = () => { const m = pattern.exec(text); if (m) { child.stdout.off('data', look); resolve(m); } };
    child.stdout.on('data', look);
    look();
  });
  child.stdout.on('data', (chunk) => { text += chunk; });
  const port = Number((await seen(/^(\d+)$/m))[1]);
  return { child, port, exited, arrived: () => seen(/got/) };
}
const get = (port, path = '/') => new Promise((resolve) => {
  http.get({ host: '127.0.0.1', port, path, agent: false }, (res) => {
    let body = '';
    res.on('data', (c) => { body += c; }).on('end', () => resolve({ body, connection: res.headers.connection }));
  }).on('error', (error) => resolve({ error: error.code }));
});

test('the demo: the drain answers every caller', () => {
  assert.equal(play({ drain: false, stillRouted: false }).failed, 1);
  assert.equal(play({ drain: false, stillRouted: true }).failed, 2);
  assert.equal(play({ drain: true, stillRouted: true }).failed, 0);
});

test('with no handler the request in flight is cut off', async (t) => {
  const server = await start(t);
  const answer = get(server.port);
  await server.arrived();
  server.child.kill('SIGTERM');
  assert.ok((await answer).error);
  assert.deepEqual(await server.exited, { code: null, signal: 'SIGTERM' });
});

test('the drain finishes the request, serves late arrivals, then exits cleanly', async (t) => {
  const server = await start(t, { DELAY: '1500', LIMIT: '8000' });
  const first = get(server.port);
  await server.arrived();
  server.child.kill('SIGTERM');
  assert.deepEqual(await first, { body: 'done', connection: 'close' });
  assert.deepEqual(await get(server.port), { body: 'done', connection: 'close' });
  assert.deepEqual(await server.exited, { code: 0, signal: null });
  assert.equal((await get(server.port)).error, 'ECONNREFUSED');
});

test('a stuck request does not hold the process past the limit', async (t) => {
  const server = await start(t, { DELAY: '50', LIMIT: '600' });
  const answer = get(server.port, '/stuck');
  await server.arrived();
  server.child.kill('SIGTERM');
  assert.deepEqual(await server.exited, { code: 1, signal: null });
  assert.ok((await answer).error);
});

test('close alone lets a busy kept alive connection carry another request', async (t) => {
  const server = http.createServer((req, res) => setTimeout(() => res.end('done'), 200));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address(); // null once closed
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  t.after(() => { agent.destroy(); server.closeAllConnections(); });
  const ask = () => new Promise((resolve, reject) => {
    const request = http.get({ host: '127.0.0.1', port, agent }, (res) => res.resume().on('end', () => resolve(request.reusedSocket)));
    request.on('error', reject);
  });
  const first = ask();
  setTimeout(() => server.close(), 50);
  assert.equal(await first, false);
  assert.equal(await ask(), true); // accepted after close()
});
