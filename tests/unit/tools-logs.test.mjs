import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseLine, fingerprint, createLog, readLogs } from '../../src/assets/js/tools/logs.mjs';

const signatures = JSON.parse(readFileSync(new URL('../../lib/log-signatures.json', import.meta.url), 'utf8'));
const sample = readFileSync(new URL('../fixtures/tools/client-errors.ndjson', import.meta.url), 'utf8');

const chunked = (text, every) => {
  const bytes = new TextEncoder().encode(text);
  return {
    size: bytes.length,
    stream: () => new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += every) c.enqueue(bytes.slice(i, i + every));
        c.close();
      },
    }),
  };
};

test('reads pino, winston and plain text lines', () => {
  assert.deepEqual(parseLine('{"level":50,"time":1766307600000,"msg":"boom"}'), { time: 1766307600000, level: 'error', message: 'boom' });
  assert.deepEqual(parseLine('{"level":"warn","timestamp":"2026-12-21T09:00:00.000Z","message":"slow"}'), { time: Date.parse('2026-12-21T09:00:00.000Z'), level: 'warn', message: 'slow' });
  assert.deepEqual(parseLine('2026-12-21T09:00:00Z ERROR Uncaught TypeError: x'), { time: Date.parse('2026-12-21T09:00:00Z'), level: 'error', message: 'Uncaught TypeError: x' });
  assert.deepEqual(parseLine('[2026-12-21T09:00:00.5Z] [WARNING] disk'), { time: Date.parse('2026-12-21T09:00:00.5Z'), level: 'warn', message: 'disk' });
  assert.deepEqual(parseLine('main.js:12 Uncaught TypeError: x'), { time: null, level: null, message: 'main.js:12 Uncaught TypeError: x' });
  assert.equal(parseLine('{"level":"error","msg":"a","stack":"    at f (x.js:1:2)"}').message, 'a\n    at f (x.js:1:2)');
});

test('fingerprints drop numbers, ids and URLs but keep quoted names', () => {
  assert.equal(
    fingerprint("Failed to execute 'setItem' on 'Storage': Setting the value of 'draft4' exceeded the quota."),
    "Failed to execute 'setItem' on 'Storage': Setting the value of 'draft<n>' exceeded the quota.",
  );
  assert.equal(
    fingerprint('Failed to fetch dynamically imported module: https://shop.example/assets/Checkout-8f2c1d.js'),
    fingerprint('Failed to fetch dynamically imported module: https://shop.example/assets/Cart-91ab2e.js'),
  );
  assert.equal(fingerprint('user 3fa85f64-5717-4562-b3fc-2c963f66afa6 hit 3 times'), 'user <id> hit <n> times');
});

test('stack lines join the entry above them and are not entries', () => {
  const log = createLog();
  for (const l of ['2026-12-21T09:00:00Z ERROR Uncaught TypeError: x', '    at a (app.js:1:36)', '    at b (app.js:1:93)', '2026-12-21T09:00:01Z INFO ok']) log.add(l);
  const r = log.result();
  assert.equal(r.entries, 2);
  assert.equal(r.groups[0].samples[0].text, 'Uncaught TypeError: x\n    at a (app.js:1:36)\n    at b (app.js:1:93)');
});

test('signatures link a group to its case; the first match wins and splits groups', () => {
  const log = createLog({ signatures });
  for (const m of ['Minified React error #418; visit', 'Minified React error #423; visit', 'Uncaught (in promise) AbortError: signal is aborted without reason']) log.add(`2026-12-21T09:00:00Z ERROR ${m}`);
  const slugs = log.result().groups.map((g) => g.slug).sort((a, b) => String(a).localeCompare(String(b)));
  assert.deepEqual(slugs, ['fetch-race-abort', 'hydration-two-trees', null]);
});

test('groups past the cap go to one overflow group per level', () => {
  const log = createLog({ maxGroups: 3 });
  for (const w of ['alpha', 'beta', 'gamma', 'delta', 'epsilon']) log.add(`ERROR ${w}`);
  const r = log.result();
  assert.equal(r.overflow, 2);
  assert.equal(r.groups.find((g) => g.fp === null).count, 2);
});

test('the sample log: counts, cases and a timeline that adds up', async () => {
  const r = await readLogs({ data: chunked(sample, 4096), signatures });
  assert.equal(r.entries, sample.trim().split('\n').length);
  assert.equal(r.untimed, 0);
  assert.ok(r.timeline.bins.length > 0 && r.timeline.bins.length <= 60, `${r.timeline.bins.length} bins`);
  const binTotal = r.timeline.bins.reduce((n, b) => n + Object.values(b).reduce((a, c) => a + c, 0), 0);
  assert.equal(binTotal, r.entries);
  for (const g of r.groups) assert.equal(g.buckets.reduce((n, [, c]) => n + c, 0), g.count);
  const linked = new Set(r.groups.map((g) => g.slug).filter(Boolean));
  for (const slug of ['deploy-skew-chunk-404', 'csp-inline-script', 'structured-clone-postmessage', 'resize-observer-loop', 'local-storage-quota', 'fetch-race-abort', 'promise-chain-errors']) {
    assert.ok(linked.has(slug), slug);
  }
});

test('streaming gives the same answer as one string, across split UTF-8 and CRLF', async () => {
  const text = sample.split('\n').slice(0, 300).join('\r\n').replace('web-vitals', 'web-vitals 検査 🧪');
  const whole = await readLogs({ data: text, signatures });
  for (const every of [1, 7, 65536]) assert.deepEqual(await readLogs({ data: chunked(text, every), signatures }), whole, `chunks of ${every}`);
});

test('gzip files stream through DecompressionStream', async () => {
  const gz = await new Response(new Blob([sample]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
  assert.deepEqual(await readLogs({ data: gz, gzip: true, signatures }), await readLogs({ data: sample, signatures }));
});

test('a binary file is refused with a plain reason', async () => {
  const png = { size: 16, stream: () => new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82])]).stream() };
  await assert.rejects(readLogs({ data: png, signatures }), /binary file/);
});
