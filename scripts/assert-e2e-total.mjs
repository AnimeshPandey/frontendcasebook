#!/usr/bin/env node
// Merge the shard reports and check that together they ran the whole suite.
// Usage: node scripts/assert-e2e-total.mjs <folder of blob reports>
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: assert-e2e-total.mjs <blob report folder>');
  process.exit(2);
}

const config = 'tests/playwright.config.ts';
const out = 'merged-e2e.json';
const npx = (args, env) =>
  execFileSync('npx', ['playwright', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...env },
  });

const listed = Number(/Total: (\d+) tests/.exec(npx(['test', '-c', config, '--list']))?.[1]);
if (!listed) throw new Error('could not read the test count from --list');

npx(['merge-reports', '--reporter=json', dir], { PLAYWRIGHT_JSON_OUTPUT_NAME: out });
const { stats } = JSON.parse(readFileSync(out, 'utf8'));
rmSync(out);

const { expected, skipped, flaky, unexpected } = stats;
const ran = expected + skipped + flaky + unexpected;
console.log(`suite ${listed} | passed ${expected} | skipped ${skipped} | flaky ${flaky} | failed ${unexpected} | total ${ran}`);

if (ran !== listed) {
  console.error(`The shards account for ${ran} tests but the suite has ${listed}.`);
  process.exit(1);
}
if (unexpected > 0) process.exit(1);
