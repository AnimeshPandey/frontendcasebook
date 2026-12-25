#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { audit, pin, DOCBLOCK } from '../index.js';

const HELP = `Usage: vitest-env-audit [--write] [--json] [-- <vitest args>]

Runs your Vitest suite twice, once as configured and once in the node environment, and
lists the test files that pass without jsdom or happy-dom, with the setup time each one
pays for a DOM it never uses.

  --write   Add "${DOCBLOCK.trim()}" to the top of each of those files.
  --json    Print the result as JSON.
  -- ...    Passed to vitest, e.g. -- --project unit or -- src/utils`;

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { write: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
} catch (e) {
  console.error(`${e.message}\n\n${HELP}`);
  process.exit(2);
}
const { values: o, positionals } = args;
if (o.help) {
  console.log(HELP);
  process.exit(0);
}

let r;
try {
  if (!o.json) console.error('Running the suite as configured, then in the node environment…');
  r = audit({ args: positionals });
} catch (e) {
  console.error(e.message);
  process.exit(2);
}
if (o.write) pin(r.candidates.map((c) => c.file));

if (o.json) {
  console.log(JSON.stringify(r, null, 2));
  process.exit(0);
}
const n = (k, one, many) => `${k} ${k === 1 ? one : many}`;
const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const list = (rows, fmt) => rows.forEach((x) => console.log(`  ${fmt(x)}`));

if (r.candidates.length) {
  console.log(`\n${n(r.candidates.length, 'file passes', 'files pass')} without a DOM. ${o.write ? 'Pinned to node' : `Pin ${r.candidates.length === 1 ? 'it' : 'them'} to node`} to save about ${sec(r.savedMs)} of environment setup per run:`);
  list(r.candidates.sort((a, b) => b.setupMs - a.setupMs), (c) => `${c.file}  (${c.env}, ${c.setupMs} ms)`);
  if (!o.write) console.log(`\nRun again with --write to add "${DOCBLOCK.trim()}" to each, or move them to a node project.`);
} else console.log('\nNo file passes without a DOM: every DOM environment in this run is used.');

if (r.skipped.length) {
  console.log(`\n${n(r.skipped.length, 'file stays', 'files stay')} on a DOM because tests in ${r.skipped.length === 1 ? 'it' : 'them'} skip themselves without one:`);
  list(r.skipped, (s) => `${s.file}: ${s.tests.length} skipped`);
}
if (r.needDom.length) {
  console.log(`\n${n(r.needDom.length, 'file needs', 'files need')} a DOM:`);
  list(r.needDom.slice(0, 15), (x) => `${x.file}: ${x.reason}`);
  if (r.needDom.length > 15) console.log(`  and ${r.needDom.length - 15} more (--json lists all).`);
}
if (r.sharedFailure) console.log(`\nEvery file failed without a DOM with the same error, so a setup file probably needs one: ${r.sharedFailure}\nGuard that code with if (typeof window !== 'undefined') and run this again.`);
if (r.pinned.length) console.log(`\n${n(r.pinned.length, 'file already picks its', 'files already pick their')} environment with a @vitest-environment comment, left as ${r.pinned.length === 1 ? 'it is' : 'they are'}.`);
if (r.failing.length) console.log(`\n${n(r.failing.length, 'file fails', 'files fail')} as configured, so they were not checked: ${r.failing.map((f) => f.file).join(', ')}`);
console.log(`\nSetup times are summed across files. With several workers the wall-clock saving is smaller.`);
