#!/usr/bin/env node
/**
 * Every book diagram a page points at must be in public/fdm/diagrams/.
 * The book sync writes new files, so a commit made with `git add -u` leaves them out.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const missing = new Set();
let checked = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(md|njk|html|json)$/.test(entry.name)) {
      for (const [url] of fs.readFileSync(file, 'utf8').matchAll(/\/fdm\/diagrams\/[a-z0-9-]+\.svg/g)) {
        checked++;
        if (!fs.existsSync(path.join(ROOT, 'public', url))) missing.add(url);
      }
    }
  }
}

walk(path.join(ROOT, 'src'));

if (!checked) {
  console.error('assert-book-diagrams: found no diagram links, so the check is not looking in the right place');
  process.exit(1);
}
if (missing.size) {
  console.error(`assert-book-diagrams: missing ${[...missing].join(', ')}`);
  process.exit(1);
}
console.log(`assert-book-diagrams: ${checked} links, all files present`);
