#!/usr/bin/env node
// Every indexable page: unique title and description, self canonical, OG image, parseable JSON-LD, breadcrumb, sitemap entry.
import { readFileSync, readdirSync, existsSync } from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const ORIGIN = 'https://frontendcasebook.com';
const report = process.argv.includes('--report');
const errors = [];
const rows = [];

const attr = (html, re) => html.match(re)?.[1]?.trim() || '';
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const types = (n) => [n?.['@type']].flat().filter(Boolean);
const walk = (n, out = []) => {
  if (Array.isArray(n)) n.forEach((x) => walk(x, out));
  else if (n && typeof n === 'object') { out.push(n); Object.values(n).forEach((v) => walk(v, out)); }
  return out;
};

const sitemap = new Set([...readFileSync(path.join(DEPLOY, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]));
// Older pages over 160 characters wait for the 8 Jan 2027 Search Console review; new pages start within it.
const LONG_OK = new Set(JSON.parse(readFileSync(new URL('./long-descriptions.json', import.meta.url), 'utf8')));
const titles = new Map();
const descs = new Map();

for (const file of readdirSync(DEPLOY, { recursive: true })) {
  if (!file.endsWith('index.html') || file.startsWith('_') || file.includes('node_modules')) continue;
  const html = readFileSync(path.join(DEPLOY, file), 'utf8');
  if (/<meta name="robots" content="noindex/.test(html) || /http-equiv="refresh"/.test(html)) continue;
  const url = `${ORIGIN}/${file.replace(/index\.html$/, '')}`;
  const title = decode(attr(html, /<title>([^<]*)<\/title>/));
  const desc = decode(attr(html, /<meta name="description" content="([^"]*)"/));
  const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/);
  const og = attr(html, /<meta property="og:image" content="([^"]*)"/);
  const blocks = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const nodes = [];
  const fail = (msg) => errors.push(`${file}: ${msg}`);
  for (const b of blocks) {
    try { nodes.push(...walk(JSON.parse(b))); } catch (e) { fail(`JSON-LD does not parse (${e.message})`); }
  }
  const all = nodes.flatMap(types);
  const main = [...new Set(all.filter((t) => !['BreadcrumbList', 'ListItem', 'Person', 'Organization', 'ImageObject', 'ContactPoint', 'EntryPoint', 'SearchAction', 'Offer', 'Thing', 'DefinedTerm', 'WebSite'].includes(t) || all.length <= 3))];
  if (!title) fail('no <title>');
  if (!desc || desc.length < 50) fail(`description missing or under 50 characters (${desc.length})`);
  if (desc.length > 160 && !LONG_OK.has(file)) fail(`description is ${desc.length} characters; keep it to 160`);
  if (desc.length <= 160 && LONG_OK.has(file)) fail('description is now 160 or fewer: remove it from long-descriptions.json');
  if (canonical !== url) fail(`canonical ${canonical || 'missing'} is not ${url}`);
  if (!og) fail('no og:image');
  else if (og.startsWith(ORIGIN) && !existsSync(path.join(DEPLOY, decodeURI(og.slice(ORIGIN.length))))) fail(`og:image ${og} is not in the build`);
  if (!blocks.length) fail('no JSON-LD');
  if (file !== 'index.html' && !all.includes('BreadcrumbList')) fail('no BreadcrumbList');
  if (!sitemap.has(url)) fail('not in sitemap.xml');
  for (const crumb of nodes.filter((n) => types(n).includes('ListItem') && typeof n.item === 'string' && n.item.startsWith(ORIGIN))) {
    if (!existsSync(path.join(DEPLOY, decodeURI(crumb.item.slice(ORIGIN.length)), 'index.html'))) fail(`breadcrumb ${crumb.item} is not in the build`);
  }
  // A guide says when its sources were checked, and its article data has to say the same.
  if (/^guides\/[^/]+\/[^/]+\/index\.html$/.test(file) && !nodes.some((n) => types(n).includes('TechArticle') && n.dateModified)) fail('a guide with no dated TechArticle');
  if (titles.has(title)) fail(`same title as ${titles.get(title)}`);
  if (descs.has(desc)) fail(`same description as ${descs.get(desc)}`);
  titles.set(title, file);
  descs.set(desc, file);
  rows.push([file.replace(/index\.html$/, '') || '/', main.join('+') || '-', og.includes('casey-share-premium') ? 'default' : 'own', all]);
}

const EXPECT = { 'tools/': 'CollectionPage', 'tools/axe/': 'WebApplication', 'tools/predict/': 'LearningResource', 'quiz/': 'LearningResource', 'book/quiz/': 'LearningResource', 'book/drill/': 'LearningResource', 'book/': 'CollectionPage', 'book/01-debounce-throttle/': 'TechArticle', 'fetch-race-abort/': 'TechArticle', 'errors/': 'CollectionPage', 'glossary/': 'DefinedTermSet' };
for (const [page, type] of Object.entries(EXPECT)) {
  const row = rows.find(([p]) => p === page);
  if (!row || !row[3].includes(type)) errors.push(`${page}: no ${type} JSON-LD`);
}

for (const loc of sitemap) {
  const rel = decodeURI(loc.slice(ORIGIN.length + 1));
  if (!existsSync(path.join(DEPLOY, rel, rel.endsWith('/') || !rel ? 'index.html' : ''))) errors.push(`sitemap.xml: ${loc} is not in the build`);
}

for (const [, img] of readFileSync(path.join(DEPLOY, 'feed.xml'), 'utf8').matchAll(/<media:thumbnail url="([^"]+)"/g)) {
  if (img.startsWith(ORIGIN) && !existsSync(path.join(DEPLOY, img.slice(ORIGIN.length)))) errors.push(`feed.xml: thumbnail ${img} is not in the build`);
}

if (report) {
  const byType = new Map();
  for (const [, t, og] of rows) { const k = `${t} (og: ${og})`; byType.set(k, (byType.get(k) || 0) + 1); }
  console.log(`${rows.length} indexable pages`);
  for (const [k, n] of [...byType].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${k}`);
  const byRule = new Map();
  for (const e of errors) { const k = e.replace(/^[^:]+: /, '').replace(/https?:\S+|\([^)]*\)|[\w./-]+\.html|\d+/g, '…'); byRule.set(k, (byRule.get(k) || 0) + 1); }
  console.log(`${errors.length} problems`);
  for (const [k, n] of [...byRule].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${k}`);
  process.exit(0);
}
if (errors.length) {
  console.error(`Page metadata check FAILED (${errors.length}):`);
  errors.slice(0, 80).forEach((e) => console.error('  ✗', e));
  process.exit(1);
}
console.log(`OK: ${rows.length} indexable pages have a unique title and description, self canonical, OG image, parseable JSON-LD, breadcrumb and a sitemap entry`);
