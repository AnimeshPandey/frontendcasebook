#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(ROOT, 'src');
const live = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/fixtures/live-slugs.json'), 'utf8'));

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

// library-entries.json is left out: its em dashes are in external article titles.
const files = [
  ...live.flatMap((s) => ['index.njk', 'case.md', 'casey.json'].map((f) => path.join(SRC, 'cases', s, f)).filter((f) => fs.existsSync(f))),
  ...['companion-lines', 'guide-lines', 'casey-hub', 'changelog', 'casey-library', 'site', 'mvp-references']
    .map((f) => path.join(SRC, '_data', `${f}.json`)),
  ...fs.readdirSync(SRC).filter((f) => f.endsWith('.njk')).map((f) => path.join(SRC, f)),
  ...walk(path.join(SRC, '_includes')).filter((f) => f.endsWith('.njk')),
  ...live.map((s) => path.join(SRC, 'assets/js/demos', `${s}.js`)),
  ...fs.readdirSync(path.join(SRC, 'assets/js')).filter((f) => f.endsWith('.js')).map((f) => path.join(SRC, 'assets/js', f)),
].filter((f) => fs.existsSync(f));

const hits = [];
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8')
    .replace(/\{#[\s\S]*?#\}|<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
    .replace(/^\s*\/\/.*$|\s\/\/\s.*$/gm, '');
  text.split('\n').forEach((line, i) => {
    // A lone "—" is an empty-value placeholder; a dash joining words is the tell.
    if (/\S\s?—\s?\S/.test(line.replace(/'—'|>—</g, ''))) {
      hits.push(`${path.relative(ROOT, file)}:${i + 1}: ${line.trim().slice(0, 110)}`);
    }
  });
}

if (hits.length) {
  console.error(`Em dashes in live content (${hits.length}). Rewrite with a colon, comma, parentheses or a new sentence:`);
  hits.slice(0, 40).forEach((h) => console.error('  ', h));
  process.exit(1);
}
console.log('OK: no em dashes in', files.length, 'live content files');
