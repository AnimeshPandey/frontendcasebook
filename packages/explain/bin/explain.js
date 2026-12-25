#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { explainFile, explainUrl } from '../index.js';

const HELP = `Usage: explain <file...> [--url <url>] [--budget <kb>] [--forbid <patterns>] [--budget-eager <kb>] [--fail-on any|<id>,<id>] [--json]

Reads Lighthouse JSON, axe results, HAR files, response headers (curl -sI output),
webpack/Vite/esbuild bundle stats, Chrome traces and logs (gzip too), and explains
each problem in plain English with a link to the Frontend Casebook case.

  --url <url>      Fetch the URL's response headers (one HEAD request) and check them.
  --budget <kb>    Chunk size limit for bundle stats, in KB (default 200).
  --forbid <list>  Fail when these reach the bundle: package names (msw, @axe-core/*) or
                   path globs (**/__mocks__/**), comma-separated. Names the import chain.
  --budget-eager <kb>  Fail when the first-load JavaScript is over this many KB.
  --fail-on <ids>  Exit 1 when a finding matches: "any", or ids such as big-chunk,har:chunk-404.
  --json           Print the results as JSON.`;

let args;
try {
  args = parseArgs({ allowPositionals: true, options: { url: { type: 'string', multiple: true }, budget: { type: 'string' }, forbid: { type: 'string' }, 'budget-eager': { type: 'string' }, 'fail-on': { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
} catch (e) {
  console.error(`${e.message}\n\n${HELP}`);
  process.exit(2);
}
const { values: o, positionals: files } = args;
if (o.help || (!files.length && !o.url)) {
  console.log(HELP);
  process.exit(o.help ? 0 : 2);
}
const budget = o.budget === undefined ? undefined : Number(o.budget);
if (budget !== undefined && !(budget > 0)) {
  console.error('--budget must be a number of KB above 0.');
  process.exit(2);
}

const forbid = (o.forbid ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const eagerKb = o['budget-eager'] === undefined ? undefined : Number(o['budget-eager']);
if (eagerKb !== undefined && !(eagerKb > 0)) {
  console.error('--budget-eager must be a number of KB above 0.');
  process.exit(2);
}
const opts = { budget, forbid, eagerKb };

const results = [];
let failed = false;
for (const f of files) {
  try { results.push(explainFile(f, opts)); } catch (e) { console.error(`${f}: ${e.message}`); failed = true; }
}
for (const u of o.url ?? []) {
  try { results.push(await explainUrl(u, opts)); } catch (e) { console.error(`${u}: ${e.message}`); failed = true; }
}

const want = (o['fail-on'] ?? '').split(',').map((s) => s.trim()).filter(Boolean);
const hits = (r) => r.findings.filter((f) => f.fails || (f.level === 'fix' && (want.includes('any') || want.includes(f.id) || want.includes(`${f.tool}:${f.id}`))));
const failing = results.flatMap(hits);

if (o.json) console.log(JSON.stringify(results, null, 2));
else {
  for (const r of results) {
    console.log(`\n${r.file}\n${r.summary}`);
    if (!r.findings.length) console.log('  No problems found.');
    for (const f of r.findings) {
      console.log(`\n  ${f.level === 'fix' ? '✗' : '·'} ${f.title}${f.detail ? ` (${f.detail})` : ''}`);
      if (f.why) console.log(`    ${f.why}`);
      if (f.fix) console.log(`    Fix: ${f.fix}`);
      for (const i of f.items ?? []) console.log(`    - ${i}`);
      if (f.case) console.log(`    Case: ${f.case}`);
    }
  }
  if (want.length || forbid.length || eagerKb) console.log(`\n${failing.length ? `${failing.length} finding(s) fail the build.` : 'Nothing fails the build.'}`);
}
process.exit(failed ? 2 : failing.length ? 1 : 0);
