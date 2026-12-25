import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { explainFile, explainUrl } from '../index.js';

const fx = (p) => new URL(`../../../tests/fixtures/tools/${p}`, import.meta.url).pathname;
const bin = new URL('../bin/explain.js', import.meta.url).pathname;
const run = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });

const FIXTURES = {
  'lighthouse-13.json': 'lighthouse',
  'lighthouse-12.json': 'lighthouse',
  'axe-two-pages.json': 'axe',
  'shop.har': 'har',
  'headers/weak-site.txt': 'headers',
  'bundle/webpack-stats.json': 'bundle',
  'bundle/vite-visualizer.json': 'bundle',
  'bundle/esbuild-meta.json': 'bundle',
  'trace/shop-trace.json.gz': 'trace',
  'client-errors.ndjson': 'logs',
};

for (const [file, kind] of Object.entries(FIXTURES)) {
  test(`${file} is read as ${kind} and explained`, () => {
    const r = explainFile(fx(file));
    assert.equal(r.kind, kind);
    assert.ok(r.summary);
    assert.ok(r.findings.length > 0);
    for (const f of r.findings) {
      assert.ok(f.title, `${f.tool}:${f.id} has a title`);
      if (f.case) assert.match(f.case, /^https:\/\/frontendcasebook\.com\/[a-z0-9-]+\/$/);
    }
  });
}

test('every case in the map is a real case page', () => {
  const map = JSON.parse(readFileSync(new URL('../lib/cases.json', import.meta.url), 'utf8'));
  const slugs = [...Object.entries(map).filter(([k]) => k !== 'signatures' && k !== 'errors').flatMap(([, m]) => Object.values(m)), ...map.signatures.map((s) => s.slug), ...map.errors.map((g) => g.slug)];
  assert.ok(slugs.length > 50);
  for (const s of slugs) assert.ok(existsSync(new URL(`../../../src/cases/${s}/index.njk`, import.meta.url)), s);
});

test('--budget changes which chunks count as too big', () => {
  const big = (kb) => explainFile(fx('bundle/webpack-stats.json'), { budget: kb }).findings.find((f) => f.id === 'big-chunk');
  assert.equal(big(1000), undefined);
  assert.ok(big(5).items.length > big(200).items.length);
});

test('--fail-on exits 1 on a match, 0 without one, and --json prints the results', () => {
  assert.equal(run(fx('headers/weak-site.txt'), '--fail-on', 'any').status, 1);
  assert.equal(run(fx('headers/weak-site.txt'), '--fail-on', 'headers:csp-unsafe-inline').status, 1);
  assert.equal(run(fx('headers/weak-site.txt'), '--fail-on', 'big-chunk').status, 0);
  const out = JSON.parse(execFileSync(process.execPath, [bin, fx('shop.har'), '--json'], { encoding: 'utf8' }));
  assert.equal(out[0].kind, 'har');
});

test('a HAR note never fails the build on its own', () => {
  const r = explainFile(fx('shop.har'));
  assert.equal(r.findings.find((f) => f.id === 'sensitive').level, 'note');
});

test('a missing file exits 2 and no arguments print the usage', () => {
  assert.equal(run('nope.json').status, 2);
  const r = run();
  assert.equal(r.status, 2);
  assert.match(r.stdout, /Usage: explain/);
});

test('--url checks the response headers', async () => {
  const server = createServer((req, res) => {
    res.setHeader('Content-Security-Policy', "script-src 'self' 'unsafe-inline'");
    res.end();
  }).listen(0);
  try {
    const r = await explainUrl(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(r.kind, 'headers');
    assert.ok(r.findings.some((f) => f.id === 'csp-unsafe-inline'));
  } finally {
    server.close();
  }
});
