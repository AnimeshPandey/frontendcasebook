#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();

const REQUIRED = [
  'index.html',
  '404.html',
  'about/index.html',
  'library/index.html',
  'account/index.html',
  'whats-new/index.html',
  'feed.xml',
  'feed.json',
  'writing/index.html',
  'sitemap.xml',
  'llms.txt',
  'llms-full.txt',
  'companies/index.html',
];

const missing = REQUIRED.filter((rel) => !fs.existsSync(path.join(DEPLOY, rel)));
if (missing.length) {
  console.error('Missing required deploy routes:');
  missing.forEach((m) => console.error('  -', m));
  process.exit(1);
}
console.log('OK:', REQUIRED.length, 'required deploy routes exist');
