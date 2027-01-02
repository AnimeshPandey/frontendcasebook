#!/usr/bin/env node
/**
 * The built site's size and file count, against a budget that keeps it on free
 * hosting: GitHub Pages takes sites up to 1 GB, and Cloudflare's free static
 * hosting 20,000 files a version. Prints one line; warns above the first number
 * and exits 1 above the second. In GitHub Actions it also adds a table to the
 * job summary and an annotation when a line is crossed.
 *
 *   node scripts/output-budget.mjs [dir]      (default: _site)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* Placeholders until the owner picks the numbers. Sizes are in MB of 1,000,000
 * bytes, the unit the hosting plan measured in. */
export const BUDGET = {
  mb: { warn: 700, fail: 800 },
  files: { warn: 18_000, fail: 20_000 },
};

/** Every file under dir, dotfiles included: how many, and their bytes. */
export function measure(dir) {
  let bytes = 0;
  let files = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        bytes += fs.statSync(p).size;
        files += 1;
      }
    }
  };
  walk(dir);
  return { bytes, files };
}

const mb = (bytes) => bytes / 1e6;
const n = (x) => x.toLocaleString('en-GB');

/** For size and for files, the highest line each is above, if any. The level
 * is 'fail' if either is above its fail line, else 'warn' if either is above
 * its warn line, else 'ok'. */
export function verdict({ bytes, files }, budget = BUDGET) {
  const measures = [
    { value: mb(bytes), lines: budget.mb, say: (line) => `${mb(bytes).toFixed(1)} MB is above the ${line} line of ${n(budget.mb[line])} MB` },
    { value: files, lines: budget.files, say: (line) => `${n(files)} files is above the ${line} line of ${n(budget.files[line])}` },
  ];
  const problems = [];
  for (const { value, lines, say } of measures) {
    const line = value > lines.fail ? 'fail' : value > lines.warn ? 'warn' : null;
    if (line) problems.push({ level: line, text: say(line) });
  }
  const level = problems.some((p) => p.level === 'fail') ? 'fail' : problems.length ? 'warn' : 'ok';
  return { level, problems };
}

/** Prints the line, any warnings, and the job summary in Actions. Returns the exit code. */
export function report(dir, budget = BUDGET, env = process.env, log = console.log) {
  const m = measure(dir);
  const { level, problems } = verdict(m, budget);
  const size = `${mb(m.bytes).toFixed(1)} MB`;
  log(`${dir}: ${size} in ${n(m.files)} files. Warn above ${n(budget.mb.warn)} MB or ${n(budget.files.warn)} files, fail above ${n(budget.mb.fail)} MB or ${n(budget.files.fail)} files.`);
  for (const p of problems) {
    log(env.GITHUB_ACTIONS ? `::${p.level === 'fail' ? 'error' : 'warning'} title=Output budget::${dir}: ${p.text}` : `${p.level}: ${p.text}`);
  }
  if (env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(env.GITHUB_STEP_SUMMARY, [
      '### Output budget',
      '',
      '| | Built | Warn above | Fail above |',
      '|---|---|---|---|',
      `| Size | ${size} | ${n(budget.mb.warn)} MB | ${n(budget.mb.fail)} MB |`,
      `| Files | ${n(m.files)} | ${n(budget.files.warn)} | ${n(budget.files.fail)} |`,
      '',
      level === 'ok' ? 'Inside the budget.' : problems.map((p) => `- ${p.level}: ${p.text}`).join('\n'),
      '',
    ].join('\n'));
  }
  return level === 'fail' ? 1 : 0;
}

/* Run as a script, not imported. Compare real paths: Node resolves the main
 * module through symlinks, but process.argv[1] keeps the path as typed. */
const runAsScript = () => {
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};

if (runAsScript()) {
  const dir = process.argv[2] || '_site';
  if (!fs.existsSync(dir)) {
    console.error(`output-budget: no ${dir}; build the site first`);
    process.exit(1);
  }
  process.exitCode = report(dir);
}
