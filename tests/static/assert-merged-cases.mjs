#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { deployRoot } from './deploy-root.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DEPLOY = deployRoot();
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/_data/manifest.json'), 'utf8'));
const read = (rel) => fs.readFileSync(path.join(DEPLOY, rel), 'utf8');
const sitemap = read('sitemap.xml');
const errors = [];

for (const c of manifest.cases.filter((x) => x.status === 'merged')) {
  const target = manifest.cases.find((x) => x.slug === c.mergedInto);
  if (target?.status !== 'live') errors.push(`${c.slug}: mergedInto "${c.mergedInto}" is not a live case`);
  const file = path.join(DEPLOY, c.slug, 'index.html');
  if (!fs.existsSync(file)) { errors.push(`${c.slug}: no page at its old URL`); continue; }
  const html = fs.readFileSync(file, 'utf8');
  if (!html.includes(`<link rel="canonical" href="https://frontendcasebook.com/${c.mergedInto}/"`)) errors.push(`${c.slug}: canonical does not name ${c.mergedInto}`);
  if (!html.includes(`href="/${c.mergedInto}/"`)) errors.push(`${c.slug}: no visible link to ${c.mergedInto}`);
  if (!html.includes(`http-equiv="refresh" content="0; url=/${c.mergedInto}/"`)) errors.push(`${c.slug}: no instant refresh to ${c.mergedInto}`);
  if (sitemap.includes(`/${c.slug}/`)) errors.push(`${c.slug}: still in sitemap.xml`);
  for (const feed of ['feed.xml', 'feed.json']) if (fs.existsSync(path.join(DEPLOY, feed)) && read(feed).includes(`/${c.slug}/`)) errors.push(`${c.slug}: still in ${feed}`);
  if (read('cases/index.html').includes(`>${c.title}<`)) errors.push(`${c.slug}: still on the case hub`);
}

if (errors.length) {
  console.error('Merged case failures:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('OK: merged cases keep a pointer page and are off the hub, sitemap and feeds');
