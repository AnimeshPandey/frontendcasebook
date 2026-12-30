#!/usr/bin/env node
// Every link from a built page to this site must reach a file, and every #anchor an id on it.
// A case that is not live yet has no page, so this also catches links written ahead of time.
import fs from 'fs';
import path from 'path';

import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const SITE = 'https://frontendcasebook.com';
// Practice pages for the tools: their links are meant to go nowhere.
const SKIP = '/tools/samples/';

const pages = fs.readdirSync(DEPLOY, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
const attribute = (name) => new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'g');
const values = (html, name) => [...html.matchAll(attribute(name))].map((m) => m[1] ?? m[2] ?? m[3]);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");

function fileFor(url) {
  let file = path.join(DEPLOY, url);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  return fs.existsSync(file) ? file : null;
}

const idsByFile = new Map();
function idsIn(file) {
  if (!idsByFile.has(file)) idsByFile.set(file, new Set(values(fs.readFileSync(file, 'utf8'), 'id').map(decode)));
  return idsByFile.get(file);
}

const bad = new Map();
let checked = 0;
for (const page of pages) {
  const from = `/${page.split(path.sep).join('/')}`;
  if (from.startsWith(SKIP)) continue;
  // Code samples and templates hold links that no reader can press.
  const html = fs.readFileSync(path.join(DEPLOY, page), 'utf8').replace(/<(script|style|pre|template|textarea)\b[\s\S]*?<\/\1>/g, ' ');
  for (const anchor of html.match(/<a\b[^>]*>/g) ?? []) {
    for (let href of values(anchor, 'href').map(decode)) {
      if (href.startsWith(SITE)) href = href.slice(SITE.length) || '/';
      if (!href || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) continue;
      const url = new URL(href, `${SITE}${from}`);
      const file = fileFor(decodeURIComponent(url.pathname));
      const id = decodeURIComponent(url.hash.slice(1));
      checked += 1;
      // "#top" and text fragments work without an id.
      const lost = !file || (id && id !== 'top' && !id.startsWith(':~:') && file.endsWith('.html') && !idsIn(file).has(id));
      if (lost) bad.set(href, from);
    }
  }
}

if (bad.size) {
  console.error(`${bad.size} internal links go nowhere:`);
  [...bad].slice(0, 30).forEach(([href, from]) => console.error(`  ${from} → ${href}`));
  process.exit(1);
}
console.log(`OK: ${checked} internal links on ${pages.length} pages resolve`);
