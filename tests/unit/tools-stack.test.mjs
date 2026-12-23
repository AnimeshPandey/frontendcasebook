import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import esbuild from 'esbuild';
import { readMap, lookup, decodeStack, parseFrame } from '../../src/assets/js/tools/stack.mjs';

const require = createRequire(import.meta.url);
const { SourceMapConsumer } = require('source-map');
const dir = new URL('../fixtures/tools/', import.meta.url);
const read = (f) => readFileSync(new URL(f, dir), 'utf8');

function bundle(minify) {
  const r = esbuild.buildSync({ entryPoints: [fileURLToPath(new URL('stack-app/main.js', dir))], bundle: true, minify, sourcemap: 'external', format: 'iife', outfile: 'out/app.js', write: false });
  const text = (end) => r.outputFiles.find((f) => f.path.endsWith(end)).text;
  return { js: text('.js'), map: JSON.parse(text('.map')) };
}

test('every position in real esbuild bundles maps where the source-map package maps it', () => {
  for (const minify of [true, false]) {
    const { js, map } = bundle(minify);
    const ours = readMap(map);
    const theirs = new SourceMapConsumer(map);
    let checked = 0;
    js.split('\n').forEach((text, i) => {
      for (let column = 0; column <= text.length; column++) {
        const want = theirs.originalPositionFor({ line: i + 1, column });
        const got = lookup(ours, i + 1, column);
        assert.deepEqual(
          got && { source: got.source, line: got.line, column: got.column, name: got.name },
          want.source == null ? null : { source: want.source, line: want.line, column: want.column, name: want.name },
          `minify ${minify}, ${i + 1}:${column}`,
        );
        checked++;
      }
    });
    assert.ok(checked > 200, `${checked} positions`);
  }
});

test('real Chrome, Firefox and Safari traces from that bundle land on the same source lines', () => {
  const map = read('app-3f9c1a.min.js.map');
  for (const engine of ['chrome', 'firefox', 'safari']) {
    const r = decodeStack({ trace: read(`stack-${engine}.txt`), maps: [{ name: 'app-3f9c1a.min.js.map', text: map }] });
    const mine = r.frames.filter((f) => f.file === 'app-3f9c1a.min.js').map((f) => `${f.original.source.split('/').pop()}:${f.original.line}`);
    assert.deepEqual(mine, ['cart.js:2', 'cart.js:6', 'cart.js:6', 'main.js:5'], engine);
    const top = r.frames[0].original;
    assert.equal(top.context.find((l) => l.n === 2).text, '  return item.price.amount * item.quantity;');
    assert.ok(r.message.startsWith('TypeError'), engine);
    assert.deepEqual(r.unused, []);
    assert.deepEqual(r.missing, ['checkout.js'], engine);
  }
});

test('frames without a map are listed, and native frames are kept', () => {
  const r = decodeStack({ trace: read('stack-chrome.txt'), maps: [] });
  assert.deepEqual(r.missing, ['app-3f9c1a.min.js', 'checkout.js']);
  assert.ok(r.frames.some((f) => f.native && f.raw === 'at Array.reduce (<anonymous>)'));
  assert.equal(r.frames[0].reason, 'no-map');
});

test('an index map with sections shifts lookups by each section offset', () => {
  const { map } = bundle(true);
  const indexed = readMap({ version: 3, sections: [{ offset: { line: 0, column: 0 }, map }, { offset: { line: 5, column: 10 }, map }] });
  const plain = readMap(map);
  assert.deepEqual(lookup(indexed, 1, 30), lookup(plain, 1, 30));
  assert.deepEqual(lookup(indexed, 6, 40), lookup(plain, 1, 30));
  assert.deepEqual(lookup(indexed, 6, 5), lookup(plain, 6, 5));
});

test('parses V8 and Gecko frames, including anonymous and async ones', () => {
  assert.deepEqual(parseFrame('    at async loadCart (https://a.example/x.js?v=2:10:5)'), { fn: 'loadCart', url: 'https://a.example/x.js?v=2', line: 10, column: 5 });
  assert.deepEqual(parseFrame('    at https://a.example/x.js:1:93'), { fn: null, url: 'https://a.example/x.js', line: 1, column: 93 });
  assert.deepEqual(parseFrame('o/<@https://a.example/x.js:1:93'), { fn: 'o/<', url: 'https://a.example/x.js', line: 1, column: 93 });
  assert.equal(parseFrame('TypeError: boom'), null);
});

test('bad input gets a plain reason', () => {
  assert.throws(() => decodeStack({ trace: 'at a (x.js:1:1)', maps: [{ name: 'a.map', text: '{' }] }), /a\.map is not valid JSON/);
  assert.throws(() => decodeStack({ trace: 'at a (x.js:1:1)', maps: [{ name: 'a.map', text: '{"version":2}' }] }), /not a version 3 source map/);
  assert.throws(() => readMap({ version: 3, sources: [], mappings: 'A!' }), /not Base64 VLQ, at position 1/);
  assert.throws(() => decodeStack({ trace: 'nothing here', maps: [] }), /No stack frames found/);
});
