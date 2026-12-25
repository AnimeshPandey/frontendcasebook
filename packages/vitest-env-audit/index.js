import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';

const REPORTER = new URL('./reporter.js', import.meta.url).pathname;
const PINNED = /@(vitest|jest)-environment\s/;
export const DOCBLOCK = '// @vitest-environment node\n';

function vitestBin(cwd) {
  try {
    const pkg = createRequire(join(cwd, 'x.js')).resolve('vitest/package.json');
    return join(dirname(pkg), 'vitest.mjs');
  } catch {
    throw new Error('Vitest was not found in this project. Run this from the folder with your vitest config.');
  }
}

export function run(cwd, args) {
  const dir = mkdtempSync(join(tmpdir(), 'vitest-env-audit-'));
  const out = join(dir, 'report.json');
  try {
    const r = spawnSync(process.execPath, [vitestBin(cwd), 'run', `--reporter=${REPORTER}`, '--passWithNoTests', ...args], { cwd, env: { ...process.env, VITEST_ENV_AUDIT_OUT: out }, encoding: 'utf8' });
    try {
      return JSON.parse(readFileSync(out, 'utf8'));
    } catch {
      throw new Error(`Vitest did not finish:\n${(r.stderr || r.stdout || '').trim().split('\n').slice(-8).join('\n')}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const passed = (f) => f.ok && f.tests.some((t) => t.state === 'passed');

export function compare(base, node, cwd = process.cwd()) {
  const byFile = new Map(node.map((f) => [f.file, f]));
  const result = { candidates: [], needDom: [], skipped: [], pinned: [], failing: [], node: [] };
  for (const b of base) {
    const file = relative(cwd, b.file);
    if (b.env === 'node') result.node.push({ file });
    else if (PINNED.test(readFileSync(b.file, 'utf8'))) result.pinned.push({ file, env: b.env });
    else if (!passed(b)) result.failing.push({ file, env: b.env });
    else {
      const n = byFile.get(b.file);
      const states = new Map((n?.tests ?? []).map((t) => [t.name, t]));
      const lost = b.tests.filter((t) => t.state === 'passed' && states.get(t.name)?.state !== 'passed');
      const entry = { file, env: b.env, setupMs: Math.round(b.setupMs) };
      if (n?.ok && !lost.length) result.candidates.push(entry);
      else if (n && !n.error && lost.every((t) => states.get(t.name)?.state === 'skipped')) result.skipped.push({ ...entry, tests: lost.map((t) => t.name) });
      else result.needDom.push({ ...entry, reason: (n?.error ?? lost.map((t) => states.get(t.name)?.error).find(Boolean) ?? 'fails without a DOM').split('\n')[0] });
    }
  }
  result.savedMs = result.candidates.reduce((s, c) => s + c.setupMs, 0);
  const reasons = new Set(result.needDom.map((f) => f.reason));
  if (result.needDom.length > 1 && !result.candidates.length && reasons.size === 1) result.sharedFailure = [...reasons][0];
  return result;
}

export function audit({ cwd = process.cwd(), args = [] } = {}) {
  return compare(run(cwd, args), run(cwd, [...args, '--environment', 'node']), cwd);
}

export function pin(files, cwd = process.cwd()) {
  for (const f of files) {
    const path = join(cwd, f);
    writeFileSync(path, DOCBLOCK + readFileSync(path, 'utf8'));
  }
}
