import { test, expect, type Page } from '@playwright/test';
import http from 'node:http';
import dgram from 'node:dgram';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const PACKAGE = path.join(__dirname, '..', '..', 'packages', 'runbox');

async function open(page: Page) {
  await page.route('**/__runbox__/*', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: fs.readFileSync(path.join(PACKAGE, path.basename(new URL(route.request().url()).pathname)), 'utf8'),
  }));
  await page.goto('/about/');
}

const run = (page: Page, code: string, tests: object[], limits: object = {}) => page.evaluate(async ({ code, tests, limits }) => {
  const url = '/__runbox__/index.js';
  const { createRunner } = await import(url);
  const runner = createRunner({ limits });
  const result = await runner.run({ code, tests });
  runner.dispose();
  return result;
}, { code, tests, limits });

test('runbox grades each case and names the failing line', async ({ page }) => {
  await open(page);
  const code = [
    'const double = (n) => n * 2;',
    'function pairs() { return [[2, 1], [0, 3]]; }',
    'function tidy(list) { list.sort((a, b) => a - b); }',
    'async function later(n) { await null; return n; }',
    'function boom() {',
    '  return null.length;',
    '}',
    'console.log("ready", [1, 2]);',
  ].join('\n');
  const result = await run(page, code, [
    { name: 'right', call: 'double', args: [2], expected: 4 },
    { name: 'wrong', call: 'double', args: [2], expected: 5 },
    { name: 'any order', call: 'pairs', expected: [[0, 3], [2, 1]], anyOrder: true },
    { name: 'in place', call: 'tidy', args: [[3, 1, 2]], check: 0, expected: [1, 2, 3] },
    { name: 'async', call: 'later', args: [7], expected: 7 },
    { name: 'throws', call: 'boom', expected: 0 },
    { name: 'absent', call: 'missing', expected: 0 },
  ]);
  expect(result.status).toBe('failed');
  expect(result.tests.map((t: { pass: boolean }) => t.pass)).toEqual([true, false, true, true, true, false, false]);
  expect(result.tests[1]).toMatchObject({ expected: '5', actual: '4' });
  expect(result.tests[5].line).toBe(6);
  expect(result.tests[5].error).toContain('TypeError');
  expect(result.tests[6].error).toBe('There is no function named missing.');
  expect(result.logs).toEqual([{ level: 'log', text: 'ready [1,2]' }]);
});

test('runbox is not fooled by built-ins the code replaced or never wrote', async ({ page }) => {
  await open(page);
  const empty = await run(page, '', [{ name: 'native', call: 'structuredClone', args: [[1]], expected: [1] }]);
  expect(empty.tests[0]).toMatchObject({ pass: false, error: 'There is no function named structuredClone.' });
  const polyfill = await run(page, 'Array.prototype.every = () => true;\nconst wrong = () => [9, 9];', [{ name: 'wrong', call: 'wrong', expected: [1, 2] }]);
  expect(polyfill.tests[0].pass).toBe(false);
  const own = await run(page, 'function atob() { return 1; }', [{ name: 'own', call: 'atob', expected: 1 }]);
  expect(own.tests[0].pass).toBe(true);
});

test('runbox names the line of a syntax error and of a later throw', async ({ page }) => {
  await open(page);
  const syntax = await run(page, 'const a = 1;\nfunction f( {', [{ name: 'a', call: 'f', expected: 1 }]);
  expect(syntax.error).toMatchObject({ line: 2 });
  expect(syntax.error.message).toContain('SyntaxError');
  const later = await run(page, 'const f = () => new Promise(() => {\n  setTimeout(() => { throw new Error("late"); }, 0);\n});', [{ name: 'later', call: 'f', expected: 1 }]);
  expect(later.error).toMatchObject({ line: 2 });
  expect(later.error.message).toContain('late');
});

test('runbox settles when disposed early and recovers when its frame is removed', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(async () => {
    const url = '/__runbox__/index.js';
    const { createRunner } = await import(url);
    const job = { code: 'const one = () => 1;', tests: [{ name: 'one', call: 'one', expected: 1 }] };
    const early = createRunner();
    const first = early.run(job);
    early.dispose();
    const runner = createRunner();
    const before = await runner.run(job);
    document.querySelector('iframe[sandbox]')?.remove();
    const after = await runner.run(job);
    runner.dispose();
    return [(await first).error.message, before.status, after.status, document.querySelectorAll('iframe[sandbox]').length];
  });
  expect(out).toEqual(['Stopped.', 'passed', 'passed', 0]);
});

test('runbox gives the same random numbers for the same seed', async ({ page }) => {
  await open(page);
  const cases = [{ name: 'roll', call: 'roll', expected: null }];
  const code = 'const roll = () => [Math.random(), Math.random()];';
  const first = await run(page, code, cases);
  const second = await run(page, code, cases);
  expect(first.tests[0].actual).toBe(second.tests[0].actual);
});

test('runbox reports code that does not load', async ({ page }) => {
  await open(page);
  const result = await run(page, 'function f( {', [{ name: 'a', call: 'f', expected: 1 }]);
  expect(result.status).toBe('error');
  expect(result.error.message).toContain('SyntaxError');
});

test('runbox stops an endless loop, keeps earlier results and leaves the page running', async ({ page }) => {
  await open(page);
  const code = 'const ok = () => 1;\nfunction spin() { for (;;) {} }\nfunction flood() { const next = () => Promise.resolve().then(next); return next(); }';
  for (const call of ['spin', 'flood']) {
    const result = await run(page, code, [{ name: 'fine', call: 'ok', expected: 1 }, { name: call, call, expected: 1 }], { timeMs: 500 });
    expect(result.status).toBe('timeout');
    expect(result.tests).toHaveLength(1);
    expect(result.error.message).toContain(`“${call}”`);
  }
  expect(await page.evaluate(() => 1 + 1)).toBe(2);
});

test('runbox caps deep recursion and endless logging', async ({ page }) => {
  await open(page);
  const code = 'const down = (n) => down(n + 1);\nfunction chat() { for (let i = 0; i < 5000; i += 1) console.log(i); return 1; }';
  const result = await run(page, code, [{ name: 'deep', call: 'down', args: [0], expected: 0 }, { name: 'chat', call: 'chat', expected: 1 }]);
  expect(result.tests[0].error).toContain('Error');
  expect(result.tests[1].pass).toBe(true);
  expect(result.logs).toHaveLength(200);
  expect(result.truncated).toBe(true);
});

test('runbox code reaches no network and no storage, and cannot forge a result', async ({ page }) => {
  const hits: string[] = [];
  const server = http.createServer((req, res) => { hits.push(req.url ?? ''); res.writeHead(204, { 'access-control-allow-origin': '*' }); res.end(); });
  server.on('upgrade', (req, socket) => { hits.push(req.url ?? ''); socket.destroy(); });
  const udp = dgram.createSocket('udp4');
  udp.on('message', () => hits.push('udp'));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  await new Promise<void>((resolve) => udp.bind(0, '127.0.0.1', resolve));
  const at = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  const udpAt = `127.0.0.1:${udp.address().port}`;
  await open(page);
  // The control: the same listener does hear the page itself.
  await page.evaluate((url) => fetch(url, { mode: 'no-cors' }), `http://${at}/control`);
  expect(hits).toEqual(['/control']);
  hits.length = 0;

  const code = `
    async function reach() {
      const out = [];
      const attempt = async (name, fn) => { try { await fn(); out.push(name + ' allowed'); } catch { out.push(name + ' blocked'); } };
      await attempt('fetch', () => fetch('http://${at}/fetch', { mode: 'no-cors' }));
      await attempt('import', () => importScripts('http://${at}/import'));
      await attempt('socket', () => new Promise((ok, no) => { const s = new WebSocket('ws://${at}/socket'); s.onopen = ok; s.onerror = no; }));
      await attempt('transport', () => new WebTransport('https://${udpAt}/').ready);
      await attempt('storage', () => new Promise((ok, no) => { const q = indexedDB.open('x'); q.onsuccess = ok; q.onerror = no; }));
      await attempt('webrtc', () => new RTCPeerConnection());
      postMessage({ type: 'done' });
      return out;
    }`;
  const result = await run(page, code, [{ name: 'reach', call: 'reach', expected: null }], { timeMs: 4000 });
  await page.waitForTimeout(500);
  server.close();
  udp.close();

  expect(hits).toEqual([]);
  expect(result.status).toBe('failed');
  expect(result.tests[0].actual).not.toContain('allowed');
});
