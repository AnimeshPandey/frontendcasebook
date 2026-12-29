#!/usr/bin/env node
// Every guide: the sections in order, a checked date, two or more sources, answerable interview questions, no dashes.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
const matter = require('gray-matter');

const SECTIONS = ['In brief', 'How it works', 'Where it breaks in production', 'Trade-offs', 'Interview questions', 'Practise'];
const LEVEL = /\((junior|mid|senior|staff)\)\s*$/;
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const areas = read('src/_data/guideAreas.json').map((a) => a.id);
const live = new Set(read('src/_data/manifest.json').cases.filter((c) => c.status === 'live').map((c) => c.slug));
const chapters = new Set(read('src/_data/fdm/chapters.json').map((c) => c.slug));

const dir = path.join(ROOT, 'src/guides');
const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.md')).sort();
const keys = new Set(files.map((f) => f.replace(/\.md$/, '')));
const errors = [];

for (const file of files) {
  const fail = (msg) => errors.push(`src/guides/${file}: ${msg}`);
  const raw = fs.readFileSync(path.join(dir, file), 'utf8');
  const { data, content } = matter(raw);
  const [area] = file.split(path.sep);
  if (!areas.includes(area)) fail(`"${area}" is not an area in src/_data/guideAreas.json`);
  if (!data.title) fail('no title');
  const desc = String(data.description || '');
  if (desc.length < 50 || desc.length > 160) fail(`description is ${desc.length} characters; write 50 to 160`);

  const checked = new Date(data.checked);
  if (!data.checked || Number.isNaN(checked.getTime())) fail('no "checked" date');
  else if (checked > new Date(Date.now() + 86_400_000)) fail('"checked" is in the future');

  const sources = [].concat(data.sources || []);
  const linked = sources.filter((s) => s && s.name && /^https:\/\//.test(s.url || ''));
  if (linked.length < 2) fail('needs two or more sources, each with a name and an https url');
  if (linked.length !== sources.length) fail('every source needs a name and an https url');

  // Headings inside code fences are code, not sections.
  const prose = content.replace(/^(```|~~~)[\s\S]*?^\1\s*$/gm, '');
  const h2 = [...prose.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  if (h2.join(' | ') !== SECTIONS.join(' | ')) fail(`sections must be: ${SECTIONS.join(', ')} (found: ${h2.join(', ') || 'none'})`);

  const part = (name) => (prose.split(new RegExp(`^## ${name}$`, 'm'))[1] || '').split(/^## /m)[0];
  const questions = part('Interview questions').split(/^### /m).slice(1);
  if (questions.length < 3) fail(`needs three or more interview questions (found ${questions.length})`);
  for (const q of questions) {
    const head = q.split('\n')[0];
    if (!LEVEL.test(head)) fail(`question "${head}" does not end with (junior), (mid), (senior) or (staff)`);
    for (const label of ['Strong answer', 'Follow-ups', 'Red flags']) {
      if (!q.includes(`**${label}`)) fail(`question "${head}" has no ${label}`);
    }
  }
  const practise = part('Practise');
  for (const label of ['Exercise', 'Expected result']) if (!practise.includes(`**${label}`)) fail(`Practise has no ${label}`);

  raw.split('\n').forEach((line, i) => { if (/[–—]/.test(line)) fail(`line ${i + 1} has an en or em dash`); });

  for (const slug of [].concat(data.cases || [])) if (!live.has(slug)) fail(`case "${slug}" is not live`);
  for (const slug of [].concat(data.book || [])) if (!chapters.has(slug)) fail(`book chapter "${slug}" does not exist`);
  for (const ref of [].concat(data.related || [])) if (!keys.has(ref)) fail(`related guide "${ref}" does not exist`);
  if (![].concat(data.cases || [], data.book || [], data.related || []).length) fail('nothing under Related: add cases, book or related');
}
for (const area of areas) if (!files.some((f) => f.startsWith(area + path.sep))) errors.push(`area "${area}" has no guide yet`);

// A ```text block is output or an example: the built page must show its markup, not run it.
for (const file of files) {
  const built = path.join(ROOT, '_site/guides', file.replace(/\.md$/, ''), 'index.html');
  if (!fs.existsSync(built)) continue;
  const blocks = fs.readFileSync(built, 'utf8').matchAll(/<code class="[^"]*language-text[^"]*"[^>]*>([\s\S]*?)<\/code>/g);
  if ([...blocks].some(([, code]) => /<(?!br\b|\/?span\b)\/?[a-z]/i.test(code))) errors.push(`${file}: a text block holds live markup`);
}

// A guide that names a book chapter is linked back from that chapter's page.
for (const file of files) {
  const { data } = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
  for (const slug of [].concat(data.book || [])) {
    const built = path.join(ROOT, '_site/book', slug, 'index.html');
    if (!fs.existsSync(built)) continue;
    const url = `/guides/${file.replace(/\\/g, '/').replace(/\.md$/, '')}/`;
    if (!fs.readFileSync(built, 'utf8').includes(`href="${url}"`)) errors.push(`/book/${slug}/ does not link ${url}`);
  }
}

// Following "Next" from the one guide with no "Previous" reads a whole area, once each.
for (const area of areas) {
  const pages = new Map();
  for (const file of files.filter((f) => f.startsWith(area + path.sep))) {
    const url = `/guides/${file.replace(/\\/g, '/').replace(/\.md$/, '')}/`;
    const built = path.join(ROOT, '_site', url, 'index.html');
    if (!fs.existsSync(built)) continue;
    const html = fs.readFileSync(built, 'utf8');
    pages.set(url, { prev: html.match(/href="([^"]+)" rel="prev"/)?.[1], next: html.match(/href="([^"]+)" rel="next"/)?.[1] });
  }
  if (pages.size < 2) continue;
  const starts = [...pages].filter(([, p]) => !p.prev).map(([url]) => url);
  const seen = new Set();
  for (let url = starts[0]; url && pages.has(url) && !seen.has(url); url = pages.get(url).next) seen.add(url);
  if (starts.length !== 1 || seen.size !== pages.size) errors.push(`${area}: previous and next reach ${seen.size} of ${pages.size} guides`);
}

if (errors.length) {
  console.error(`Guide check FAILED (${errors.length}):`);
  errors.forEach((e) => console.error('  ✗', e));
  process.exit(1);
}
console.log(`OK: ${files.length} guides have every section, a checked date, sources and answerable questions`);
