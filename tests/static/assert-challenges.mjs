#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const DIR = path.join(DEPLOY, 'challenges');
const read = (file) => fs.readFileSync(path.join(DEPLOY, file), 'utf8');
const errors = [];
const slugs = fs.readdirSync(path.join(import.meta.dirname, '../../src/challenges'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

for (const file of fs.readdirSync(DIR, { recursive: true })) {
  const full = path.join(DIR, file);
  if (fs.statSync(full).isDirectory()) continue;
  if (path.basename(file) !== 'index.html') {
    errors.push(`challenges/${file} should not be published`);
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  if (/<meta name="robots" content="noindex/.test(head)) errors.push(`challenges/${file}: still noindex`);
  if (file === 'index.html') continue;
  const policy = head.search(/<meta http-equiv="Content-Security-Policy" content="frame-src 'none'"/);
  if (policy === -1 || policy > head.indexOf('<script')) errors.push(`challenges/${file}: frame-src 'none' must come before any script`);
}

const list = fs.existsSync(path.join(DIR, 'index.html')) ? read('challenges/index.html') : '';
if (!list) errors.push('there is no /challenges/ page');
const sitemap = read('sitemap.xml');
for (const url of ['/challenges/', ...slugs.map((s) => `/challenges/${s}/`)]) {
  if (url !== '/challenges/' && !list.includes(`href="${url}"`)) errors.push(`/challenges/ does not link to ${url}`);
  const times = sitemap.split(`frontendcasebook.com${url}<`).length - 1;
  if (times !== 1) errors.push(`sitemap.xml lists ${url} ${times} times`);
}
if (!/<nav[^>]*>[\s\S]*?href="\/challenges\/"/.test(read('about/index.html'))) errors.push('the site menu does not link to /challenges/');
if (!read('index.html').includes('href="/challenges/"')) errors.push('the home page does not mention the challenges');

const frames = read('assets/js/challenges/frames.js');
if (!/['"]allow-scripts allow-forms['"]/.test(frames)) errors.push('the sandbox attribute changed');

if (errors.length) {
  console.error('✗ Challenges:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log(`✓ ${slugs.length} challenges listed, indexable and locked down`);
