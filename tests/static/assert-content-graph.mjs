#!/usr/bin/env node
// Nothing is an island: every post, tool and challenge has a link from the body of a page that is not a list of them,
// every case or guide that reading.json names exists, and no page is a dead end.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SITE = path.join(ROOT, '_site');
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const errors = [];

const reading = read('src/_data/reading.json');
const cases = new Set(read('src/_data/manifest.json').cases.map((c) => c.slug));
for (const [url, { cases: slugs = [], guides = [] }] of Object.entries(reading)) {
  if (!fs.existsSync(path.join(SITE, url, 'index.html'))) errors.push(`reading.json: ${url} is not a page`);
  for (const slug of slugs) if (!cases.has(slug)) errors.push(`reading.json: ${url} names a case that does not exist: ${slug}`);
  for (const key of guides) if (!fs.existsSync(path.join(ROOT, 'src/guides', `${key}.md`))) errors.push(`reading.json: ${url} names a guide that does not exist: ${key}`);
}

// A case, a guide and a book page link from their body. A hub or a list does not count.
const folders = (dir) => fs.readdirSync(path.join(SITE, dir), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const sources = [
  ...read('src/_data/manifest.json').cases.filter((c) => c.status === 'live').map((c) => c.slug),
  ...folders('guides').flatMap((area) => folders(`guides/${area}`).map((slug) => `guides/${area}/${slug}`)),
  ...folders('book').map((slug) => `book/${slug}`).filter((p) => /^book\/\d/.test(p)),
];
const linked = new Set();
for (const page of sources) {
  const file = path.join(SITE, page, 'index.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const main = html.slice(html.indexOf('<main'), html.lastIndexOf('</main>')).replace(/<(nav|header|footer|script|template)\b[\s\S]*?<\/\1>/g, '');
  for (const [, href] of main.matchAll(/<a\b[^>]*\shref="(\/(?:writing|tools|challenges)\/[a-z0-9-]+\/)[^"]*"/g)) linked.add(href);
}

const pages = ['writing', 'tools', 'challenges'].flatMap((dir) => folders(dir).map((slug) => `/${dir}/${slug}/`))
  .filter((url) => fs.existsSync(path.join(SITE, url, 'index.html')));
for (const url of pages) if (!linked.has(url)) errors.push(`${url} has no link from any case, guide or chapter: add it to src/_data/reading.json`);

// No dead ends: each content page links from its body to another content page, not only to a list.
const ONWARD = /<a\b[^>]*\shref="\/((?:guides\/[a-z0-9-]+|book(?:\/rounds)?|drills|challenges|tools|writing)\/[a-z0-9-]+|[a-z0-9-]+)\/(?:[#?][^"]*)?"/g;
const caseUrls = new Set(cases);
const everyPage = [
  ...sources,
  ...['challenges', 'drills', 'tools', 'writing', 'book/rounds'].flatMap((dir) => folders(dir).map((slug) => `${dir}/${slug}`)),
];
let checked = 0;
for (const page of everyPage) {
  const file = path.join(SITE, page, 'index.html');
  if (!fs.existsSync(file)) continue;
  const html = fs.readFileSync(file, 'utf8');
  const main = html.slice(html.indexOf('<main'), html.lastIndexOf('</main>')).replace(/<(nav|header|script|template)\b[\s\S]*?<\/\1>/g, '');
  const onward = [...main.matchAll(ONWARD)].map((m) => m[1])
    .filter((to) => to !== page && (to.includes('/') ? to !== 'book/rounds' && to !== 'book/quiz' : caseUrls.has(to)));
  checked++;
  if (!onward.length) errors.push(`/${page}/ is a dead end: nothing in its body leads to another page`);
}

if (errors.length) {
  console.error(`✗ content graph: ${errors.length} problem(s)\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`✓ content graph: ${pages.length} posts, tools and challenges are each linked from a case, guide or chapter; none of ${checked} content pages is a dead end`);
