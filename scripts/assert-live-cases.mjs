#!/usr/bin/env node
/**
 * After eleventy build: assert every live manifest case has _site/{slug}/index.html,
 * and that Casey's voice is in _site for live cases and no others.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'src/_data/manifest.json'), 'utf8')
);
const live = manifest.cases.filter((c) => c.status === 'live');
const siteDir = path.join(ROOT, '_site');
const missing = [];

for (const c of live) {
  const html = path.join(siteDir, c.slug, 'index.html');
  if (!fs.existsSync(html)) missing.push(c.slug);
}

if (missing.length) {
  console.error('Missing built pages for live cases:');
  missing.forEach((s) => console.error('  -', s));
  process.exit(1);
}
// Casey's voice ships for live cases only (lib/live-voice.js): each live case has
// every file it has in src, and no other case has a folder.
const liveSlugs = new Set(live.map((c) => c.slug));
const voiceSrc = path.join(ROOT, 'src/assets/casey/voice');
const voiceOut = path.join(siteDir, 'assets/casey/voice');
const dirs = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : []);
const voiceErrors = [];
for (const slug of dirs(voiceSrc).filter((s) => liveSlugs.has(s))) {
  const want = fs.readdirSync(path.join(voiceSrc, slug)).length;
  const got = fs.existsSync(path.join(voiceOut, slug)) ? fs.readdirSync(path.join(voiceOut, slug)).length : 0;
  if (got !== want) voiceErrors.push(`${slug}: ${got} of ${want} voice files in _site`);
}
for (const slug of dirs(voiceOut).filter((s) => !liveSlugs.has(s))) voiceErrors.push(`${slug}: voice in _site but the case is not live`);
if (voiceErrors.length) {
  console.error('Voice files do not match the live cases:');
  voiceErrors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
// The portfolio hero shows this number.
const stats = JSON.parse(fs.readFileSync(path.join(siteDir, 'casebook-stats.json'), 'utf8'));
if (stats.liveCases !== live.length) {
  console.error(`casebook-stats.json liveCases is ${stats.liveCases}, manifest has ${live.length} live cases`);
  process.exit(1);
}
console.log('OK:', live.length, 'live case pages exist under _site/, with voice for live cases only');
