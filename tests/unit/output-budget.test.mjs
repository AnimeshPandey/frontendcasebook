import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { measure, report, verdict } from '../../scripts/output-budget.mjs';

const budget = { mb: { warn: 700, fail: 800 }, files: { warn: 18_000, fail: 20_000 } };

describe('output budget', () => {
  it('counts every file under the folder, dotfiles and nested ones included, and their bytes', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));
    fs.mkdirSync(path.join(dir, 'a/b'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), 'x'.repeat(10));
    fs.writeFileSync(path.join(dir, '.nojekyll'), '');
    fs.writeFileSync(path.join(dir, 'a/b/voice.mp3'), 'y'.repeat(25));
    assert.deepEqual(measure(dir), { bytes: 35, files: 3 });
    fs.rmSync(dir, { recursive: true });
  });

  it('is ok up to and including each line', () => {
    assert.deepEqual(verdict({ bytes: 700e6, files: 18_000 }, budget), { level: 'ok', problems: [] });
  });

  it('warns above a warn line, and names which one', () => {
    const size = verdict({ bytes: 700e6 + 1, files: 100 }, budget);
    assert.equal(size.level, 'warn');
    assert.deepEqual(size.problems, [{ level: 'warn', text: '700.0 MB is above the warn line of 700 MB' }]);
    const files = verdict({ bytes: 1, files: 18_001 }, budget);
    assert.equal(files.level, 'warn');
    assert.deepEqual(files.problems, [{ level: 'warn', text: '18,001 files is above the warn line of 18,000' }]);
  });

  it('fails above a fail line, on size or on files', () => {
    assert.equal(verdict({ bytes: 800e6 + 1, files: 100 }, budget).level, 'fail');
    const both = verdict({ bytes: 900e6, files: 20_001 }, budget);
    assert.equal(both.level, 'fail');
    assert.deepEqual(both.problems.map((p) => p.level), ['fail', 'fail']);
  });

  it('on a fail, still names a measure that is only above its warn line', () => {
    const mixed = verdict({ bytes: 850e6, files: 19_000 }, budget);
    assert.equal(mixed.level, 'fail');
    assert.deepEqual(mixed.problems, [
      { level: 'fail', text: '850.0 MB is above the fail line of 800 MB' },
      { level: 'warn', text: '19,000 files is above the warn line of 18,000' },
    ]);
  });

  it('in Actions, annotates each crossed line, writes the summary table, and returns 1 only on a fail', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));
    for (let i = 0; i < 3; i++) fs.writeFileSync(path.join(dir, `${i}.html`), 'x');
    const summary = path.join(dir, '..', `${path.basename(dir)}-summary.md`);
    const env = { GITHUB_ACTIONS: 'true', GITHUB_STEP_SUMMARY: summary };
    const lines = [];
    const tiny = (warn, fail) => ({ mb: { warn: 1, fail: 2 }, files: { warn, fail } });

    assert.equal(report(dir, tiny(5, 9), env, (l) => lines.push(l)), 0);
    assert.equal(lines.length, 1);
    assert.match(lines[0], /: 0\.0 MB in 3 files\. Warn above 1 MB or 5 files, fail above 2 MB or 9 files\.$/);

    lines.length = 0;
    assert.equal(report(dir, tiny(2, 9), env, (l) => lines.push(l)), 0);
    assert.match(lines[1], /^::warning title=Output budget::.*: 3 files is above the warn line of 2$/);

    lines.length = 0;
    assert.equal(report(dir, tiny(1, 2), env, (l) => lines.push(l)), 1);
    assert.match(lines[1], /^::error title=Output budget::.*: 3 files is above the fail line of 2$/);

    const table = fs.readFileSync(summary, 'utf8');
    assert.equal(table.match(/### Output budget/g).length, 3);
    assert.match(table, /\| Files \| 3 \| 1 \| 2 \|/);
    fs.rmSync(dir, { recursive: true });
    fs.rmSync(summary);
  });

  it('runs when started through a symlinked path, and fails when the folder is missing', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'budget-'));
    fs.mkdirSync(path.join(dir, 'site'));
    fs.writeFileSync(path.join(dir, 'site/index.html'), 'x');
    const link = path.join(dir, 'link.mjs');
    fs.symlinkSync(fileURLToPath(new URL('../../scripts/output-budget.mjs', import.meta.url)), link);
    const run = (target) => spawnSync(process.execPath, [link, target], { encoding: 'utf8', env: { PATH: process.env.PATH } });
    const ok = run(path.join(dir, 'site'));
    assert.equal(ok.status, 0);
    assert.match(ok.stdout, /: 0\.0 MB in 1 files\./);
    const missing = run(path.join(dir, 'nope'));
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /build the site first/);
    fs.rmSync(dir, { recursive: true });
  });
});
