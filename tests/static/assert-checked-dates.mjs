#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { deployRoot } from './deploy-root.mjs';

const require = createRequire(import.meta.url);
const { lastChecked, fromChecks } = require('../../lib/corrections.js');
const { liveCases } = require('../../lib/case-navigation.js');
const checks = require('../../src/_data/checks.json');
const DEPLOY = deployRoot();
const errors = [];
const read = (p) => {
  const f = path.join(DEPLOY, p);
  if (!fs.existsSync(f)) { errors.push(`missing ${p}`); return ''; }
  return fs.readFileSync(f, 'utf8');
};
const cover = (html) => (html.match(/<p class="case-cover__note"[\s\S]*?<\/p>/) || [''])[0];

const checked = lastChecked(checks);
let withDate = 0;
for (const c of liveCases) {
  const note = cover(read(`${c.slug}/index.html`));
  const date = checked[c.slug];
  const shown = note.match(/Checked against its sources <a href="\/checked\/#check-([^"]+)"><time datetime="([^"]+)"/);
  if (date) {
    if (!shown || shown[1] !== c.slug || shown[2] !== date) errors.push(`${c.slug}: checked ${date} but the cover note does not say so`);
    else withDate++;
  } else if (/Checked against its sources/.test(note)) errors.push(`${c.slug}: shows a checked date with no check record`);
}

const page = read('checked/index.html');
for (const slug of Object.keys(checked)) if (!page.includes(`id="check-${slug}"`)) errors.push(`/checked/ has no row id for ${slug}`);

const corrections = fromChecks(require('../../src/_data/corrections.json'), checks);
const listed = read('corrections/index.html');
for (const c of corrections) if (!listed.includes(`href="/${c.slug}/"`)) errors.push(`/corrections/ does not list ${c.slug}`);
if (!read('sitemap.xml').includes('/corrections/</loc>')) errors.push('sitemap has no /corrections/');

if (errors.length) {
  console.error(`assert-checked-dates: ${errors.length} problem(s)\n  ${errors.slice(0, 30).join('\n  ')}`);
  process.exit(1);
}
console.log(`OK: ${withDate} checked cases show their date, the rest show none; /corrections/ lists ${corrections.length}`);
