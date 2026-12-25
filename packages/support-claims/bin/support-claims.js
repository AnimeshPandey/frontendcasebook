#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { check, stub, webFeatures } from '../index.js';

const USAGE = `Usage: support-claims [files or folders] [--claims support-claims.json] [--data web-features.json] [--write] [--json]

Finds browser-support claims in your docs ("Chrome 116", "Baseline since January 2025"),
and checks each one listed in the claims file against web-features.
  --write   add every claim not listed yet to the claims file, with the versions it states
  --data    a web-features data.json to use instead of fetching the latest
Exit code 1 when a claim changed, its quote is gone, or a claim is not listed or has no key.`;

const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  claims: { type: 'string', default: 'support-claims.json' }, data: { type: 'string' },
  write: { type: 'boolean' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
} });
if (values.help) { console.log(USAGE); process.exit(0); }

const EXT = new Set(['.md', '.mdx', '.markdown', '.html', '.htm', '.njk', '.txt']);
const SKIP = /(^|\/)(node_modules|\.git|dist|build|_site)(\/|$)/;
const posix = (p) => relative(process.cwd(), p).split(sep).join('/');
const files = new Map();
for (const root of positionals.length ? positionals : ['.']) {
  const list = statSync(root).isDirectory() ? readdirSync(root, { recursive: true }).map((f) => join(root, f)) : [root];
  for (const f of list) if (EXT.has(extname(f)) && !SKIP.test(posix(f)) && statSync(f).isFile()) files.set(posix(f), readFileSync(f, 'utf8'));
}
const store = existsSync(values.claims) ? JSON.parse(readFileSync(values.claims, 'utf8')) : {};
const claims = store.claims ?? [];
const ignore = store.ignore ?? [];
for (const c of claims) if (!files.has(c.file) && existsSync(c.file)) files.set(c.file, readFileSync(c.file, 'utf8'));

const { version, data } = await webFeatures(values.data);
const results = check({ files, claims, ignore }, data);
if (values.write) {
  const added = results.filter((r) => r.verdict === 'unlisted');
  if (added.length) {
    writeFileSync(values.claims, JSON.stringify({ ...store, claims: [...claims, ...added.map((r) => stub(r.file, r.quote))], ignore }, null, 2) + '\n');
    for (const r of added) Object.assign(r, { verdict: 'no-key', notes: [`Added to ${values.claims}: fill in its key, or move it to "ignore" with a reason.`] });
  }
}

if (values.json) console.log(JSON.stringify(results, null, 2));
else {
  const GROUPS = [['changed', 'Changed'], ['gone', 'Gone'], ['unlisted', 'Not listed'], ['no-key', 'Needs a key'], ['refresh', 'Still true, and there is more to say']];
  for (const [v, title] of GROUPS) {
    const rows = results.filter((r) => r.verdict === v);
    if (!rows.length) continue;
    console.log(`\n${title} (${rows.length})`);
    for (const r of rows) console.log(`- ${r.file}: "${r.quote}"${r.key ? ` (\`${r.key}\`)` : ''}${r.notes.length ? `. ${r.notes.join(' ')}` : ''}`);
  }
  const count = (v) => results.filter((r) => r.verdict === v).length;
  console.log(`\n${claims.length} ${claims.length === 1 ? 'claim' : 'claims'} in ${files.size} ${files.size === 1 ? 'file' : 'files'} checked against web-features ${version}: ${count('ok')} still ${count('ok') === 1 ? 'matches' : 'match'}.`);
}
process.exit(results.some((r) => ['changed', 'gone', 'unlisted', 'no-key'].includes(r.verdict)) ? 1 : 0);
