import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import { createGunzip, createGzip } from 'node:zlib';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-answer-that-arrived-all-at-once.js');

const page = readFileSync(new URL('../../src/cases/the-answer-that-arrived-all-at-once/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test('the demo: only a proxy without the opt out holds the parts', () => {
  assert.deepEqual(play({ optedOut: false }).arrivals, [5, 5, 5, 5, 5]);
  assert.deepEqual(play({ optedOut: true }).arrivals, [1, 2, 3, 4, 5]);
  assert.deepEqual(play({ optedOut: false, local: true }).arrivals, [1, 2, 3, 4, 5]);
});

async function ask(t, handler, { fails = false } = {}) {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  async function* parts() {
    yield 'one';
    await gate; // the model is still writing
    if (fails) throw new Error('model call dropped');
    yield 'two';
  }
  const server = http.createServer((req, res) => handler(res, parts()));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const res = await new Promise((resolve) => http.get({ port: server.address().port, host: '127.0.0.1', agent: false }, resolve));
  let body = '';
  res.on('data', (chunk) => (body += chunk));
  await pause(80);
  const early = body;
  release();
  await new Promise((resolve) => res.on('end', resolve));
  return { headers: res.headers, early, body };
}

test('the first handler on the page streams when nothing is in between', async (t) => {
  const { streamAnswer } = await load(blocks[0]);
  const { early, body, headers } = await ask(t, streamAnswer);
  assert.equal(early, 'data: "one"\n\n');
  assert.equal(body, 'data: "one"\n\ndata: "two"\n\n');
  assert.equal(headers['x-accel-buffering'], undefined);
});

test('the second handler opts out and keeps a quiet connection busy', async (t) => {
  const { streamThroughProxies } = await load(blocks[1]);
  const { early, body, headers } = await ask(t, (res, parts) => streamThroughProxies(res, parts, { every: 20 }));
  assert.equal(headers['x-accel-buffering'], 'no');
  assert.equal(headers['cache-control'], 'no-cache, no-transform');
  assert.match(early, /^data: "one"\n\n(: waiting\n\n)+$/);
  assert.ok(body.endsWith('data: "two"\n\nevent: done\ndata: {}\n\n'));
});

test('the second handler says when the model call broke', async (t) => {
  const { streamThroughProxies } = await load(blocks[1]);
  const { body } = await ask(t, (res, parts) => streamThroughProxies(res, parts), { fails: true });
  assert.ok(body.endsWith('event: failed\ndata: {}\n\n'));
  assert.ok(!body.includes('event: done'));
});

test('the second handler stops the model call when the reader leaves', async (t) => {
  const { streamThroughProxies } = await load(blocks[1]);
  const stop = new AbortController();
  async function* parts() {
    yield 'one';
    await new Promise((resolve) => stop.signal.addEventListener('abort', resolve, { once: true }));
  }
  let finished;
  const done = new Promise((resolve) => (finished = resolve));
  const server = http.createServer((req, res) => streamThroughProxies(res, parts(), { stop }).then(finished));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const req = http.get({ port: server.address().port, host: '127.0.0.1', agent: false }, (res) => res.once('data', () => req.destroy()));
  req.on('error', () => {});
  await done;
  assert.equal(stop.signal.aborted, true);
});

test('gzip holds a small write until it is flushed', async () => {
  const { gzipForStreams } = await load(blocks[2]);
  const arrived = async (gzip) => {
    const gunzip = createGunzip();
    let text = '';
    gunzip.on('data', (chunk) => (text += chunk));
    gzip.pipe(gunzip);
    gzip.write('data: "one"\n\n');
    await pause(50);
    gzip.end();
    return text;
  };
  assert.equal(await arrived(createGzip()), '');
  assert.equal(await arrived(gzipForStreams()), 'data: "one"\n\n');
});
