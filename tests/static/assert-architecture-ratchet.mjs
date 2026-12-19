#!/usr/bin/env node
// Each count may only fall, and a fall must be recorded, so the baseline always states where the repo is.
import fs from 'node:fs';
import { measure, BASELINE } from '../../scripts/architecture-metrics.mjs';

const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
const now = measure();
const worse = [], better = [];
for (const [k, v] of Object.entries(now)) {
  if (!(k in base)) worse.push(`${k}: ${v} (not in the baseline)`);
  else if (v > base[k]) worse.push(`${k}: ${base[k]} → ${v}`);
  else if (v < base[k]) better.push(`${k}: ${base[k]} → ${v}`);
}

if (worse.length) {
  console.error('Architecture ratchet: these went up. Use the shared component, token or data file instead:');
  worse.forEach((w) => console.error('  -', w));
}
if (better.length) {
  console.error('Architecture ratchet: these went down. Record it with `npm run metrics -- --write`:');
  better.forEach((b) => console.error('  -', b));
}
if (worse.length || better.length) process.exit(1);
console.log(`OK: architecture ratchet holds on ${Object.keys(now).length} counts`);
