#!/usr/bin/env node
// Counts of what makes a site-wide change touch many files. `--write` records them as the new baseline.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const BASELINE = path.join(ROOT, 'tests/static/architecture-baseline.json');

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const list = (dir, test) => fs.readdirSync(path.join(ROOT, dir)).filter(test).map((f) => path.join(dir, f));
const count = (files, re) => files.reduce((n, f) => n + (read(f).match(re) || []).length, 0);

export function measure() {
  const cases = fs.readdirSync(path.join(ROOT, 'src/cases'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `src/cases/${e.name}`);
  const pages = cases.map((c) => `${c}/index.njk`).filter((f) => fs.existsSync(path.join(ROOT, f)));
  const demos = list('src/assets/js/demos', (f) => f.endsWith('.js'));
  const css = [...list('src/assets/css', (f) => f.endsWith('.css')), 'public/assets/theme.css'];
  const front = (f) => read(f).split(/^---$/m)[1] || '';
  const manifest = JSON.parse(read('src/_data/manifest.json')).cases;
  const COPIED = ['title', 'track', 'readMin', 'principle', 'demoType', 'flagship', 'publishedAt'];

  return {
    'Inline styles in case pages': count(pages, /style="/g),
    'Inline style strings in demos': count(demos, /style="|cssText/g),
    'Raw hex colours in demos': count(demos, /#[0-9a-fA-F]{3,6}\b/g),
    'Raw hex colours in stylesheets': count(css, /#[0-9a-fA-F]{3,6}\b/g),
    'Per-case data files': cases.filter((c) => fs.readdirSync(path.join(ROOT, c)).some((f) => f.endsWith('.11tydata.js'))).length,
    'Front-matter defaults repeated per case': pages.reduce((n, f) => n + (front(f).match(/^(layout|permalink|schemaType|ogImage):/gm) || []).length, 0),
    'Related-case titles copied by hand': pages.reduce((n, f) => n + (front(f).match(/^[ \t]+title:/gm) || []).length, 0),
    'References footers included by hand': count(pages, /include 'partials\/case-references\.njk'/g),
    'Demo heights typed into case pages': count(pages, /style="min-height:/g),
    'Topic counts kept by hand': (read('src/_data/hub-facets.json').match(/"count":/g) || []).length,
    'Manifest fields copied from front matter': manifest.reduce((n, c) => n + COPIED.filter((k) => k in c).length, 0),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = measure();
  const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
  const w = Math.max(...Object.keys(now).map((k) => k.length));
  for (const [k, v] of Object.entries(now)) console.log(`${k.padEnd(w)}  ${String(v).padStart(6)}${k in base && base[k] !== v ? `  (baseline ${base[k]})` : ''}`);
  if (process.argv.includes('--write')) {
    fs.writeFileSync(BASELINE, JSON.stringify(now, null, 2) + '\n');
    console.log(`\nWrote ${path.relative(ROOT, BASELINE)}`);
  }
}
