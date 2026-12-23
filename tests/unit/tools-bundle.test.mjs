import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { explainBundle, packageOf, overBudget, readBundle, ORDER } from '../../src/assets/js/tools/bundle.mjs';

const read = (f) => readFileSync(new URL(`../fixtures/tools/bundle/${f}`, import.meta.url), 'utf8');
const SAMPLES = { webpack: 'webpack-stats.json', esbuild: 'esbuild-meta.json', visualizer: 'vite-visualizer.json' };
const ids = (r) => r.findings.map((f) => f.id);
const item = (r, id) => r.findings.find((f) => f.id === id)?.items;

test('package names and versions come from pnpm, Yarn and plain node_modules paths', () => {
  assert.deepEqual(packageOf('node_modules/.pnpm/date-core@1.4.0/node_modules/date-core/index.js'), { name: 'date-core', version: '1.4.0', root: 'node_modules/.pnpm/date-core@1.4.0/node_modules/date-core' });
  assert.equal(packageOf('node_modules/.pnpm/@scope+ui@2.0.0_react@19.0.0/node_modules/@scope/ui/a.js').version, '2.0.0');
  assert.equal(packageOf('node_modules/.pnpm/@scope+ui@2.0.0_react@19.0.0/node_modules/@scope/ui/a.js').name, '@scope/ui');
  assert.deepEqual(packageOf('.yarn/cache/lodash-npm-4.17.21-6382451519-eb835a2e51.zip/node_modules/lodash/map.js'), { name: 'lodash', version: '4.17.21', root: '.yarn/cache/lodash-npm-4.17.21-6382451519-eb835a2e51.zip/node_modules/lodash' });
  assert.deepEqual(packageOf('node_modules/a/node_modules/b/x.js'), { name: 'b', version: null, root: 'node_modules/a/node_modules/b' });
  assert.equal(packageOf('src/main.js'), null);
});

for (const [format, file] of Object.entries(SAMPLES)) {
  test(`the real ${format} sample: same app, same findings`, () => {
    const r = explainBundle(read(file));
    assert.equal(r.format, format);
    assert.ok(r.findings.every((f) => ORDER.includes(f.id)));
    assert.deepEqual(item(r, 'duplicate').map((d) => [d.name, d.copies.map((c) => c.version)]), [['date-core', ['2.1.0', '1.4.0']]]);
    assert.deepEqual(item(r, 'duplicate')[0].copies[1].importers, ['legacy-picker@0.9.4/index.js']);
    assert.equal(item(r, 'big-chunk').length, 1);
    assert.equal(item(r, 'big-chunk')[0].initial, false);
    assert.deepEqual(item(r, 'one-import').map((p) => [p.name, p.importers]), [['all-locales', ['src/admin.js']], ['chart-kit', ['src/admin.js', 'src/main.js']]]);
    assert.equal(r.largest[0].package, 'all-locales');
    assert.deepEqual(r.packages.map((p) => p.name), ['all-locales', 'chart-kit', 'date-core', 'date-core', 'tiny-utils', 'legacy-picker']);
    const utils = r.removed.find((x) => x.name === 'tiny-utils');
    assert.equal(utils.files, 12);
    assert.equal(r.packages.find((p) => p.name === 'tiny-utils').files, 1);
  });
}

test('webpack: the chart library keeps ten unused files for their side effects', () => {
  const r = explainBundle(read(SAMPLES.webpack));
  assert.equal(r.tool, 'webpack 5.104.1');
  const s = item(r, 'side-effects');
  assert.deepEqual(s.map((p) => [p.name, p.unusedFiles, p.used, p.provided.length]), [['chart-kit', 10, ['barChart', 'lineChart'], 12]]);
  assert.deepEqual(r.chunks.map((c) => [c.name, c.bytes, c.initial]), [['704', 229266, false], ['main', 34252, true], ['198', 211, false]]);
  assert.equal(r.removed.find((x) => x.name === 'tiny-utils').bytes, 9637);
  assert.ok(!JSON.stringify(r).includes('scratchpad'));
});

test('esbuild: static imports from the entry decide which chunks load first', () => {
  const r = explainBundle(read(SAMPLES.esbuild));
  assert.deepEqual(r.chunks.map((c) => [c.name.replace(/-[A-Z0-9]{8}/, ''), c.initial, c.entry]), [['dist-esbuild/admin.js', false, true], ['dist-esbuild/chunk.js', true, false], ['dist-esbuild/main.js', true, true]]);
  assert.ok(!ids(r).includes('side-effects'));
});

test('visualizer: gzip sizes come through, sizes are labelled as rendered', () => {
  const r = explainBundle(read(SAMPLES.visualizer));
  assert.match(r.tool, /Rollup 4\.70\.1/);
  assert.ok(r.chunks.every((c) => c.gzip > 0));
  assert.match(r.sizes.chunk, /before minification/);
  assert.ok(r.largest.some((x) => x.path === 'virtual:vite/preload-helper.js'));
});

test('the size limit is the reader\'s, in 1024-byte KB', () => {
  const { chunks } = explainBundle(read(SAMPLES.webpack));
  assert.deepEqual(overBudget(chunks, 200).map((c) => c.name), ['704']);
  assert.deepEqual(overBudget(chunks, 30).map((c) => c.name), ['704', 'main']);
  assert.deepEqual(overBudget(chunks, 224), []);
  assert.deepEqual(overBudget(chunks, 223).map((c) => c.name), ['704']);
});

test('multi-compiler webpack stats are merged with each child named', () => {
  const one = JSON.parse(read(SAMPLES.webpack));
  const r = explainBundle({ version: one.version, children: [{ ...one, name: 'client' }, { ...one, name: 'legacy' }] });
  assert.equal(r.chunkCount, 6);
  assert.ok(r.chunks.some((c) => c.name === 'legacy: main'));
});

test('other reports get a plain reason, not a crash', () => {
  const no = (input, re) => assert.throws(() => explainBundle(input), re);
  no('', /empty/);
  no('<!DOCTYPE html><html>', /HTML/);
  no('{"a": 1', /not valid JSON/);
  no('{"src/main.js": {"file": "assets/main.js", "isEntry": true}}', /manifest\.json/);
  no('[{"label": "main.js", "statSize": 1, "parsedSize": 1, "groups": []}]', /webpack-bundle-analyzer/);
  no('{"lighthouseVersion": "13.0.0"}', /Lighthouse/);
  no('{"log": {"entries": []}}', /HAR/);
  no('{"version": 1, "tree": {}}', /raw-data/);
  no('{"hash": "x", "chunks": [], "assets": []}', /no module list/);
  no('{"x": 1}', /not a webpack stats file/);
});

test('log lines before the JSON are skipped and counted', () => {
  const text = `asset main.js 1 KiB\n${read(SAMPLES.esbuild)}`;
  assert.equal(readBundle(text).skipped, 20);
  assert.equal(explainBundle(text).skipped, 20);
});

test('worst cases: 40+ chunks, long names, emoji, no packages and one module', () => {
  const outputs = {};
  const inputs = {};
  for (let i = 0; i < 45; i++) {
    const name = `src/${'a very long folder name with spaces '.repeat(3)}${i}-📦-模块.js`;
    inputs[name] = { bytes: 10, imports: [] };
    outputs[`dist/${'x'.repeat(80)}${i}.js`] = { bytes: (i + 1) * 10000, entryPoint: name, imports: [], inputs: { [name]: { bytesInOutput: 10 } } };
  }
  const r = explainBundle({ inputs, outputs });
  assert.equal(r.chunkCount, 45);
  assert.equal(r.packageCount, 0);
  assert.equal(item(r, 'big-chunk').length, 25);
  assert.ok(r.chunks.every((c) => c.initial));
  const one = explainBundle({ inputs: { 'a.js': { bytes: 1, imports: [] } }, outputs: { 'out.js': { bytes: 1, entryPoint: 'a.js', imports: [], inputs: { 'a.js': { bytesInOutput: 1 } } } } });
  assert.deepEqual([one.chunkCount, one.moduleCount, one.findings.length, one.removed.length], [1, 1, 0, 0]);
});
