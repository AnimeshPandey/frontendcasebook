#!/usr/bin/env node
// Counts are derived at build time; a category must still have a chip to be filterable.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const facets = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/_data/hub-facets.json'), 'utf8')
);
const entries = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/_data/library-entries.json'), 'utf8')
);

const real = new Map();
entries.forEach((e) => {
  (e.categories || []).forEach((id) => {
    real.set(id, { total: (real.get(id)?.total || 0) + 1 });
  });
});

const errors = [];
// Also catch a category present in the real data but missing from the chip
// list entirely (a reader would have no way to filter to it).
const declaredIds = new Set(facets.categories.map((c) => c.id));
for (const id of real.keys()) {
  if (!declaredIds.has(id)) {
    errors.push(`"${id}" appears on ${real.get(id).total} library entries but has no chip in hub-facets.json`);
  }
}

if (errors.length) {
  console.error('Library category failures:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log(
  'OK: every category on', entries.length, 'library entries has a chip'
);
