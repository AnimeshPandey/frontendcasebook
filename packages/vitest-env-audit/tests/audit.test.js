import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { audit, compare } from '../index.js';

const here = new URL('.', import.meta.url).pathname;
const bin = new URL('../bin/vitest-env-audit.js', import.meta.url).pathname;
const cli = (cwd, ...args) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });
const copy = (name) => {
  const dir = mkdtempSync(join(here, '.run-'));
  cpSync(join(here, name), dir, { recursive: true });
  return dir;
};

test('finds the file that passes without a DOM, and keeps the ones that need or skip without one', () => {
  const r = audit({ cwd: join(here, 'fixture') });
  assert.deepEqual(r.candidates.map((c) => c.file), ['src/math.test.js']);
  assert.ok(r.candidates[0].setupMs > 0 && r.savedMs === r.candidates[0].setupMs);
  assert.deepEqual(r.needDom.map((c) => [c.file, c.reason]), [['src/dom.test.js', 'document is not defined']]);
  assert.deepEqual(r.skipped.map((c) => [c.file, c.tests]), [['src/guarded.test.js', ['reads the viewport']]]);
  assert.deepEqual(r.pinned.map((c) => c.file), ['src/pinned.test.js']);
});

test('--write pins the passing files to node, and a second run finds nothing left', () => {
  const dir = copy('fixture');
  try {
    const first = cli(dir, '--write');
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /1 file passes without a DOM\. Pinned to node to save about \d+\.\d s/);
    assert.ok(readFileSync(join(dir, 'src/math.test.js'), 'utf8').startsWith('// @vitest-environment node\n'));
    assert.equal(readFileSync(join(dir, 'src/dom.test.js'), 'utf8').includes('@vitest-environment'), false);
    const again = JSON.parse(cli(dir, '--json').stdout);
    assert.deepEqual(again.candidates, []);
    assert.equal(again.pinned.length, 2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a setup file that needs a DOM is named instead of blaming every test file', () => {
  const r = cli(join(here, 'fixture-setup'));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /No file passes without a DOM/);
  assert.match(r.stdout, /a setup file probably needs one: window is not defined/);
});

test('arguments after -- go to vitest', () => {
  const r = JSON.parse(cli(join(here, 'fixture'), '--json', '--', 'src/math').stdout);
  assert.deepEqual([...r.candidates, ...r.needDom, ...r.skipped, ...r.pinned].map((c) => c.file), ['src/math.test.js']);
});

test('files already on node, and files that fail as configured, are left out', () => {
  const f = (file, env, ok, state) => ({ file: join(here, 'fixture/src', file), env, ok, setupMs: 1, tests: [{ name: 't', state }] });
  const r = compare([f('math.test.js', 'node', true, 'passed'), f('dom.test.js', 'jsdom', false, 'failed')], [], join(here, 'fixture'));
  assert.deepEqual(r.node.map((x) => x.file), ['src/math.test.js']);
  assert.deepEqual(r.failing.map((x) => x.file), ['src/dom.test.js']);
});

test('outside a Vitest project it exits 2 and says why', () => {
  const r = cli(tmpdir());
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Vitest was not found in this project/);
});
