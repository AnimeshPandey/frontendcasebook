import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import * as acorn from 'acorn';
import { BANK, SOURCES } from '../../src/assets/js/tools/predict-bank.mjs';
import { TOPICS, LEVELS, score, shuffle, queue, nextId, tally, readProgress, writeProgress, workerSource } from '../../src/assets/js/tools/predict.mjs';

const require = createRequire(import.meta.url);
const { cases } = require('../../src/_data/manifest.json');
const recorded = require('../fixtures/tools/predict/runs.json');
const live = new Set(cases.filter((c) => c.status === 'live').map((c) => c.slug));
const hash = (code) => createHash('sha256').update(code).digest('hex').slice(0, 16);
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test('the bank has 15 snippets for each topic, each shaped as the page expects', () => {
  assert.equal(BANK.length, 60);
  assert.equal(new Set(BANK.map((s) => s.id)).size, 60);
  for (const t of TOPICS) assert.equal(BANK.filter((s) => s.topic === t.id).length, 15, t.id);
  for (const s of BANK) {
    assert.match(s.id, new RegExp(`^${s.topic}-\\d\\d$`), s.id);
    assert.ok(LEVELS.includes(s.level), s.id);
    const lines = s.code.split('\n').length;
    assert.ok(lines >= 4 && lines <= 15, `${s.id} has ${lines} lines of code`);
    assert.ok(s.expected.length >= 3 && s.expected.length <= 7, `${s.id} logs ${s.expected.length} lines`);
    assert.equal(new Set(s.expected).size, s.expected.length, `${s.id} logs a line twice`);
    assert.ok(s.expected.every((line) => typeof line === 'string' && line.trim() === line && line), s.id);
    assert.match(s.why, /[.!?]$/, s.id);
    const sentences = s.why.split(/(?<=[.!?])\s+/).length;
    assert.ok(sentences >= 2 && sentences <= 3, `${s.id} why has ${sentences} sentences`);
    assert.ok(SOURCES[s.source], `${s.id} source has no title`);
    assert.match(new URL(s.source).host, /^(developer\.mozilla\.org|html\.spec\.whatwg\.org|tc39\.es)$/, s.id);
  }
});

test('each snippet links a live case', () => {
  for (const s of BANK) assert.ok(live.has(s.case), `${s.id} → ${s.case} is not live`);
});

test('snippets use nothing a worker lacks or a run could reach outside itself', () => {
  const banned = new Set(['document', 'window', 'requestAnimationFrame', 'process', 'setImmediate', 'fetch', 'XMLHttpRequest', 'importScripts', 'WebSocket', 'indexedDB', 'caches', 'Math', 'Date', 'performance', 'crypto']);
  for (const s of BANK) {
    const ast = acorn.parse(s.code, { ecmaVersion: 'latest', sourceType: 'script' });
    const walk = (node, inFn) => {
      if (!node || typeof node.type !== 'string') return;
      if (node.type === 'Identifier') assert.ok(!banned.has(node.name), `${s.id} uses ${node.name}`);
      if (node.type === 'ImportExpression') assert.fail(`${s.id} uses import()`);
      if (node.type === 'ThisExpression') assert.ok(inFn, `${s.id} uses this at the top level`);
      const fn = inFn || (/Function/.test(node.type) && node.type !== 'ArrowFunctionExpression') || node.type === 'PropertyDefinition';
      for (const v of Object.values(node)) for (const child of [v].flat()) if (child && typeof child === 'object') walk(child, fn);
    };
    walk(ast, false);
  }
});

const runInNode = (id) => new Promise((resolve, reject) => {
  const child = `
    import vm from 'node:vm';
    const [engine, bank, id] = process.argv.slice(1);
    const { workerSource } = await import(engine);
    const s = (await import(bank)).BANK.find((x) => x.id === id);
    const out = { lines: [], errors: [], due: 0 };
    globalThis.self = { postMessage: (m) => (typeof m.line === 'string' ? out.lines.push(m.line) : m.error && out.errors.push(m.error)) };
    setTimeout(() => process.exit(), 400).unref();
    const real = setTimeout;
    let now = 0;
    globalThis.setTimeout = (fn, ms, ...args) => {
      const due = now + Math.max(0, Number(ms) || 0);
      out.due = Math.max(out.due, due);
      return real(() => { now = due; fn(...args); }, ms);
    };
    process.on('uncaughtException', (e) => out.errors.push(String(e)));
    process.on('unhandledRejection', (e) => out.errors.push('unhandled ' + e));
    process.on('exit', () => process.stdout.write(JSON.stringify(out)));
    vm.runInThisContext(workerSource(s.code));`;
  const args = ['--input-type=module', '-e', child, new URL('../../src/assets/js/tools/predict.mjs', import.meta.url).href, new URL('../../src/assets/js/tools/predict-bank.mjs', import.meta.url).href, id];
  execFile(process.execPath, args, { timeout: 5000 }, (err, stdout) => (err ? reject(err) : resolve(JSON.parse(stdout))));
});

test('every snippet prints its expected order when run in Node, inside the timer budget', async () => {
  const todo = [...BANK];
  const lane = async () => {
    for (let s; (s = todo.shift()); ) {
      const got = await runInNode(s.id);
      assert.deepEqual(got.errors, [], s.id);
      assert.deepEqual(got.lines, s.expected, s.id);
      assert.ok(got.due <= 200, `${s.id} schedules timers up to ${got.due} ms`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, lane));
});

test('recorded browser runs printed the expected order for the current code', () => {
  assert.deepEqual(Object.keys(recorded.runs).sort(), BANK.map((s) => s.id).sort());
  for (const s of BANK) {
    const r = recorded.runs[s.id];
    assert.equal(r.code, hash(s.code), `${s.id} changed since its browser runs were recorded`);
    for (const engine of Object.keys(recorded.engines)) assert.deepEqual(r[engine], s.expected, `${s.id} in ${engine}`);
  }
});

test('the worker source logs before the snippet and stays in sloppy mode', () => {
  const src = workerSource('console.log(1)');
  assert.ok(src.endsWith('console.log(1)\n'));
  assert.ok(!/^\s*['"]use strict['"]/.test(src));
});

test('score counts the longest run of lines already in order', () => {
  const real = ['a', 'b', 'c', 'd'];
  assert.deepEqual(score(real, ['a', 'b', 'c', 'd']), { right: true, inOrder: 4, off: [false, false, false, false], misplaced: [], unplaced: [] });
  const swap = score(real, ['b', 'a', 'c', 'd']);
  assert.equal(swap.right, false);
  assert.equal(swap.inOrder, 3);
  assert.equal(swap.off.filter(Boolean).length, 1);
  const moved = score(real, ['d', 'a', 'b', 'c']);
  assert.deepEqual(moved.misplaced, ['d']);
  assert.equal(moved.inOrder, 3);
  const reversed = score(real, ['d', 'c', 'b', 'a']);
  assert.equal(reversed.inOrder, 1);
  assert.equal(reversed.misplaced.length, 3);
  const partial = score(real, ['a', 'c']);
  assert.equal(partial.right, false);
  assert.deepEqual(partial.unplaced, ['b', 'd']);
  assert.deepEqual(score(real, ['a', 'x', 'b']).off, [false, true, false]);
});

test('shuffle never shows the answer order and keeps every line', () => {
  for (const s of BANK) {
    const rand = seeded(s.id.length * 7919 + s.expected.length);
    for (let i = 0; i < 200; i++) {
      const out = shuffle(s.expected, rand);
      assert.notDeepEqual(out, s.expected, s.id);
      assert.deepEqual([...out].sort(), [...s.expected].sort(), s.id);
    }
  }
  assert.deepEqual(shuffle(['a', 'b', 'c'], () => 0.999), ['b', 'c', 'a']);
  assert.deepEqual(shuffle(['a']), ['a']);
});

test('mixed interleaves topics and next picks unanswered, then wrong', () => {
  const mixed = queue(BANK, 'mixed');
  assert.equal(mixed.length, 60);
  assert.deepEqual(mixed.slice(0, 4).map((s) => s.topic), TOPICS.map((t) => t.id));
  assert.equal(queue(BANK, 'this').length, 15);
  const ids = queue(BANK, 'closures').map((s) => s.id);
  assert.equal(nextId(BANK, 'closures', {}, null), ids[0]);
  assert.equal(nextId(BANK, 'closures', { [ids[1]]: true }, ids[0]), ids[2]);
  const allDone = Object.fromEntries(ids.map((id) => [id, true]));
  assert.equal(nextId(BANK, 'closures', { ...allDone, [ids[3]]: false }, ids[5]), ids[3]);
  assert.equal(nextId(BANK, 'closures', allDone, ids[14]), ids[0]);
  assert.deepEqual(tally(BANK, 'closures', { [ids[0]]: true, [ids[1]]: false, 'this-01': true }), { total: 15, answered: 2, right: 1 });
});

test('progress read from storage drops anything it does not recognise', () => {
  const p = { 'this-01': true, 'promises-02': false };
  assert.deepEqual(readProgress(writeProgress(p), BANK), p);
  for (const junk of ['', 'null', '[]', '{"v":2,"done":{"this-01":true}}', '{"v":1,"done":"x"}', '{', '"text"']) assert.deepEqual(readProgress(junk, BANK), {}, junk);
  assert.deepEqual(readProgress('{"v":1,"done":{"this-01":"yes","nope-01":true,"this-02":false,"__proto__":true}}', BANK), { 'this-02': false });
});
