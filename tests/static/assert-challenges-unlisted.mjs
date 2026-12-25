#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const DIR = path.join(DEPLOY, 'challenges');
const errors = [];

for (const file of fs.readdirSync(DIR, { recursive: true })) {
  const full = path.join(DIR, file);
  if (fs.statSync(full).isDirectory()) continue;
  if (path.basename(file) !== 'index.html') {
    errors.push(`challenges/${file} should not be published`);
    continue;
  }
  const html = fs.readFileSync(full, 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  if (!/<meta name="robots" content="noindex/.test(head)) errors.push(`challenges/${file}: not noindex`);
  const policy = head.search(/<meta http-equiv="Content-Security-Policy" content="frame-src 'none'"/);
  if (policy === -1 || policy > head.indexOf('<script')) errors.push(`challenges/${file}: frame-src 'none' must come before any script`);
}

for (const file of fs.readdirSync(DEPLOY, { recursive: true })) {
  if (!/\.(html|xml|json|txt|js|webmanifest)$/.test(file) || /^(assets[\\/]js[\\/])?challenges[\\/]/.test(file)) continue;
  if (/\/challenges\/(?!index\.md")[a-z]/.test(fs.readFileSync(path.join(DEPLOY, file), 'utf8'))) errors.push(`${file} points at a challenge page`);
}

const frames = fs.readFileSync(path.join(DEPLOY, 'assets/js/challenges/frames.js'), 'utf8');
if (!/['"]allow-scripts allow-forms['"]/.test(frames)) errors.push('the sandbox attribute changed');

if (errors.length) {
  console.error('✗ Challenges:');
  errors.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('✓ Challenge pages are noindex, locked down and linked from nowhere');
