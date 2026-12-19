#!/usr/bin/env node
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = resolve(ROOT, 'src/_data/manifest.json');
const FIXTURE = resolve(ROOT, 'tests/fixtures/live-slugs.json');
const HUB_LIVE = resolve(ROOT, 'src/_data/hub-live-cases.json');

function main() {
  const all = process.argv.includes('--all-authored');
  const data = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  const now = new Date();
  const iso = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  const flipped = [];

  for (const c of data.cases ?? []) {
    const due = all
      ? c.status === 'authored'
      : c.status === 'scheduled' && c.scheduledPublishAt && new Date(c.scheduledPublishAt) <= now;
    if (!due) continue;
    c.status = 'live';
    c.publishedAt = iso;
    flipped.push(c.slug);
  }

  if (!flipped.length) {
    console.log('No cases due for publish.');
    return;
  }

  writeFileSync(MANIFEST, JSON.stringify(data, null, 2) + '\n', 'utf8');
  const liveCases = data.cases.filter((c) => c.status === 'live');
  const live = liveCases.map((c) => c.slug);
  writeFileSync(FIXTURE, JSON.stringify(live, null, 2) + '\n');
  const hub = liveCases.map((c) => ({ slug: c.slug, title: c.title, track: c.track, mvpLaunch: !!c.mvpLaunch }));
  writeFileSync(HUB_LIVE, JSON.stringify({ cases: hub }, null, 2) + '\n');
  flipped.forEach((s) => console.log(`flipped: ${s}`));
  console.log(`\nTotal flipped: ${flipped.length}; live now: ${live.length}`);

  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `flipped_slugs=${flipped.join(',')}\nflipped_count=${flipped.length}\n`, 'utf8');
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
