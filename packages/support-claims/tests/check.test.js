import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, stub } from '../index.js';

const bin = new URL('../bin/support-claims.js', import.meta.url).pathname;
const fixture = new URL('./fixture/', import.meta.url).pathname;
const data = JSON.parse(readFileSync(join(fixture, 'web-features.json'), 'utf8'));
const read = (p) => readFileSync(join(fixture, p), 'utf8');
const files = new Map(['docs/guide.md', 'docs/notes.md'].map((p) => [p, read(p)]));
const { claims, ignore } = JSON.parse(read('claims.json'));

test('each claim is compared with web-features; moved quotes and unlisted mentions are found', () => {
  const r = check({ files, claims, ignore }, data);
  const by = (v) => r.filter((x) => x.verdict === v).map((x) => x.quote);
  assert.deepEqual(by('ok'), ['(Chrome 116, Firefox 124, Safari 17.4)']);
  assert.deepEqual(by('refresh'), ['The dialog element has been Baseline since March 2022']);
  assert.deepEqual(by('changed'), ['shipped in Chrome 141, Firefox 150 and Safari 27']);
  assert.match(r.find((x) => x.verdict === 'changed').notes.join(' '), /Firefox 151, not 150.*no longer lists Safari/);
  assert.deepEqual(by('gone'), ['from Chrome 99']);
  assert.deepEqual(by('unlisted'), ['Container queries are Baseline widely available since August 2025']);
});

test('a stub reads the browser versions and the Baseline date from the quote', () => {
  assert.deepEqual(stub('a.md', 'in Chrome 115, Safari 26 and Firefox 159'), { file: 'a.md', quote: 'in Chrome 115, Safari 26 and Firefox 159', key: '', support: { chrome: '115', safari: '26', firefox: '159' } });
  assert.deepEqual(stub('a.md', 'Baseline widely available since August 2025').baseline, 'high 2025-08');
  assert.equal(stub('a.md', 'Baseline since January 2026').baseline, 'low 2026-01');
});

test('the command exits 1 on a problem, --write adds stubs, and a stub with no key still fails', () => {
  const dir = mkdtempSync(join(tmpdir(), 'support-claims-'));
  try {
    cpSync(fixture, dir, { recursive: true });
    const run = (...a) => spawnSync(process.execPath, [bin, 'docs', '--claims', 'claims.json', '--data', 'web-features.json', ...a], { cwd: dir, encoding: 'utf8' });
    const first = run();
    assert.equal(first.status, 1);
    assert.match(first.stdout, /Changed \(1\)[\s\S]*Firefox 151, not 150/);
    assert.match(first.stdout, /Gone \(1\)[\s\S]*docs\/gone\.md/);
    assert.match(first.stdout, /Not listed \(1\)[\s\S]*docs\/notes\.md: "Container queries/);
    const none = spawnSync(process.execPath, [bin, 'docs', '--data', 'web-features.json'], { cwd: dir, encoding: 'utf8' });
    assert.match(none.stdout, /Not listed \(5\)/);
    assert.equal(run('--write').status, 1);
    const saved = JSON.parse(readFileSync(join(dir, 'claims.json'), 'utf8'));
    assert.equal(saved.claims.length, 5);
    assert.equal(saved.claims[4].baseline, 'high 2025-08');
    assert.equal(saved.claims[4].key, '');
    const again = run();
    assert.match(again.stdout, /Needs a key \(1\)/);
    assert.doesNotMatch(again.stdout, /Not listed/);
    const json = JSON.parse(run('--json').stdout);
    assert.equal(json.find((x) => x.verdict === 'changed').key, 'api.Document.ariaNotify');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
