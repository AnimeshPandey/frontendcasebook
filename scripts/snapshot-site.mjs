#!/usr/bin/env node
// Usage: snapshot-site.mjs save <dir> | compare <dir>. Builds are deterministic, so pages compare byte for byte.
import fs from 'node:fs';
import path from 'node:path';

const SITE = path.resolve('_site');
const TEXT = new Set(['.html', '.json', '.xml', '.txt', '.md', '.css', '.js', '.webmanifest']);
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? walk(p, base) : TEXT.has(path.extname(e.name)) ? [path.relative(base, p)] : [];
});

const [cmd, dir] = process.argv.slice(2);
if (!['save', 'compare'].includes(cmd) || !dir) {
  console.error('Usage: node scripts/snapshot-site.mjs save <dir> | compare <dir>');
  process.exit(2);
}
const snap = path.resolve(dir);

if (cmd === 'save') {
  fs.rmSync(snap, { recursive: true, force: true });
  const files = walk(SITE);
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(snap, f)), { recursive: true });
    fs.copyFileSync(path.join(SITE, f), path.join(snap, f));
  }
  console.log(`Saved ${files.length} files from _site to ${dir}`);
  process.exit(0);
}

const before = new Set(walk(snap));
const after = new Set(walk(SITE));
const removed = [...before].filter((f) => !after.has(f));
const added = [...after].filter((f) => !before.has(f));
const changed = [...after].filter((f) => before.has(f) && !fs.readFileSync(path.join(snap, f)).equals(fs.readFileSync(path.join(SITE, f))));

const firstDiff = (f) => {
  const a = fs.readFileSync(path.join(snap, f), 'utf8').split('\n');
  const b = fs.readFileSync(path.join(SITE, f), 'utf8').split('\n');
  const i = a.findIndex((line, n) => line !== b[n]);
  const at = i === -1 ? a.length : i;
  return `    line ${at + 1}\n    - ${(a[at] ?? '').trim().slice(0, 200)}\n    + ${(b[at] ?? '').trim().slice(0, 200)}`;
};

console.log(`${after.size} files: ${changed.length} changed, ${added.length} added, ${removed.length} removed`);
for (const f of changed.slice(0, 40)) console.log(`  ~ ${f}\n${firstDiff(f)}`);
if (changed.length > 40) console.log(`  … and ${changed.length - 40} more changed`);
for (const f of added.slice(0, 20)) console.log(`  + ${f}`);
for (const f of removed.slice(0, 20)) console.log(`  - ${f}`);
process.exit(changed.length + added.length + removed.length ? 1 : 0);
