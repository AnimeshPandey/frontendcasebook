#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true })
  .flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));

// Challenge starter files are candidates' code, not site styles.
const files = [
  ...fs.readdirSync(path.join(ROOT, 'src/assets/css')).filter((f) => f.endsWith('.css')).map((f) => path.join(ROOT, 'src/assets/css', f)),
  ...walk(path.join(ROOT, 'public/assets')).filter((f) => f.endsWith('.css')),
];
const RAW = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/g;

const hits = [];
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''));
  text.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(RAW)) hits.push(`${path.relative(ROOT, file)}:${i + 1}  ${m[0]}`);
  });
}

if (hits.length) {
  console.error(`✗ ${hits.length} raw colour(s) in stylesheets. Add a token to tokens/tokens.json and use var(--name):\n  ${hits.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ No raw colours in ${files.length} stylesheets; tokens/tokens.json holds them all`);
