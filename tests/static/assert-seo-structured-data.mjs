#!/usr/bin/env node
/**
 * assert-seo-structured-data.mjs — verify JSON-LD structured data on key pages.
 *
 * Checks:
 *   - Hub has WebSite + ItemList schema
 *   - A sample case page has LearningResource + BreadcrumbList schema
 *   - BreadcrumbList does not contain ?track= query URLs (broken breadcrumb regression)
 *   - Account page carries robots noindex, and robots.txt blocks only training crawlers
 *   - Internal links use folder URLs, never index.html
 */
import { readFileSync, readdirSync, existsSync } from 'fs';
import path from 'path';
import { deployRoot } from './deploy-root.mjs';

const DEPLOY = deployRoot();
const errors = [];

function readHtml(rel) {
  const file = path.join(DEPLOY, rel);
  if (!existsSync(file)) { errors.push(`Missing: ${rel}`); return ''; }
  return readFileSync(file, 'utf8');
}

function extractJsonLd(html) {
  const schemas = [];
  const re = /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    try { schemas.push(JSON.parse(m[1])); } catch (_) {}
  }
  return schemas;
}

const isType = (n, type) => [n?.['@type']].flat().includes(type);
function hasType(schemas, type) {
  return schemas.flat().some((s) => isType(s, type) || (s['@graph'] || []).some((n) => isType(n, type)));
}

// ── Hub ───────────────────────────────────────────────────────────────────────
const hubHtml = readHtml('index.html');
if (hubHtml) {
  const schemas = extractJsonLd(hubHtml);
  if (!hasType(schemas, 'WebSite')) errors.push('hub: missing WebSite JSON-LD');
  if (!hasType(schemas, 'ItemList')) errors.push('hub: missing ItemList JSON-LD (case discovery carousel)');
}

// ── Sample case ───────────────────────────────────────────────────────────────
const SAMPLE_SLUG = 'fetch-race-abort';
const caseHtml = readHtml(`${SAMPLE_SLUG}/index.html`);
if (caseHtml) {
  const schemas = extractJsonLd(caseHtml);
  if (!hasType(schemas, 'LearningResource')) errors.push(`${SAMPLE_SLUG}: missing LearningResource JSON-LD`);
  if (!hasType(schemas, 'BreadcrumbList')) errors.push(`${SAMPLE_SLUG}: missing BreadcrumbList JSON-LD`);

  // BreadcrumbList must not contain ?track= (broken URL regression)
  const breadcrumb = schemas.flat().flatMap((s) =>
    isType(s, 'BreadcrumbList') ? [s] : (s['@graph'] || []).filter((n) => isType(n, 'BreadcrumbList'))
  );
  for (const bc of breadcrumb) {
    const items = bc.itemListElement || [];
    for (const item of items) {
      const id = item['@id'] || (item.item && item.item['@id']) || '';
      if (id.includes('?track=')) {
        errors.push(`${SAMPLE_SLUG}: BreadcrumbList item has ?track= query URL — regression (was ${id})`);
      }
    }
  }

  // LearningResource must have isAccessibleForFree and learningResourceType
  const lr = schemas.flat().flatMap((s) =>
    isType(s, 'LearningResource') ? [s] : (s['@graph'] || []).filter((n) => isType(n, 'LearningResource'))
  );
  for (const r of lr) {
    if (!r.isAccessibleForFree) errors.push(`${SAMPLE_SLUG}: LearningResource missing isAccessibleForFree`);
    if (!r.learningResourceType) errors.push(`${SAMPLE_SLUG}: LearningResource missing learningResourceType`);
    if (!Array.isArray(r.citation) || !r.citation.length || r.citation.some((c) => !/^https?:\/\//.test(c.url) || !c.name)) errors.push(`${SAMPLE_SLUG}: LearningResource citation missing or malformed`);
    if (!r.dateModified || r.dateModified.slice(0, 10) < String(r.datePublished).slice(0, 10)) errors.push(`${SAMPLE_SLUG}: dateModified earlier than datePublished`);
  }
}

// ── Account page noindex ──────────────────────────────────────────────────────
const accountHtml = readHtml('account/index.html');
if (accountHtml && !/noindex/.test(accountHtml)) {
  errors.push('account page: missing <meta name="robots" content="noindex"> — should not be crawled');
}

// A page blocked in robots.txt hides its noindex from crawlers
const robots = readFileSync(path.join(DEPLOY, 'robots.txt'), 'utf8');
const TRAINING = ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended'];
for (const group of robots.split(/\n\s*\n/)) {
  const agents = [...group.matchAll(/^User-agent:[ \t]*(\S+)/gim)].map((m) => m[1]);
  if (agents.length && agents.every((a) => TRAINING.includes(a))) continue;
  for (const [, blocked] of group.matchAll(/^Disallow:[ \t]*(\S+)/gim)) {
    errors.push(`robots.txt: Disallow ${blocked} for ${agents.join(', ')} (use noindex on the page instead)`);
  }
}
for (const a of TRAINING) {
  if (!new RegExp(`^User-agent:[ \\t]*${a}\\s*$`, 'im').test(robots)) errors.push(`robots.txt: no Disallow group for the training crawler ${a}`);
}

// ── Links use the canonical URL ───────────────────────────────────────────────
for (const file of readdirSync(DEPLOY, { recursive: true })) {
  if (!file.endsWith('.html')) continue;
  const bad = readHtml(file).match(/href="\/(?:[^"]*\/)?index\.html[^"]*"/);
  if (bad) errors.push(`${file}: ${bad[0]} should link to the folder URL`);
  const md = readHtml(file).match(/type="text\/markdown" href="https:\/\/frontendcasebook\.com\/([^"]*)"/);
  if (md && !(existsSync(path.join(DEPLOY, md[1])) && readFileSync(path.join(DEPLOY, md[1]), 'utf8').startsWith('# '))) errors.push(`${file}: Markdown alternate ${md[1]} is missing or has no title`);
  const twice = readHtml(file).match(/<(?:title|meta)[^>]*&amp;(?:amp|lt|gt|quot|#39);/);
  if (twice) errors.push(`${file}: escaped twice, shows "${twice[0].slice(-12)}" to readers and search`);
}

// ── What agents check (is-agentic) ────────────────────────────────────────────
const firstHeading = hubHtml.match(/<h([1-6])[\s>]/);
if (firstHeading?.[1] !== '1') errors.push(`hub: first heading in the source is an h${firstHeading?.[1]}, not the h1`);
const people = [hubHtml, caseHtml, readHtml('about/index.html')].flatMap((h) => extractJsonLd(h)).flat().flatMap((s) => [s, s.author, ...(s['@graph'] || [])]).filter((n) => n?.['@type'] === 'Person');
if (!people.length || people.some((n) => !n.description)) errors.push('Person JSON-LD without a description');
if (people.some((n) => n['@id'] !== 'https://anmshpndy.com/#person' || n.url !== 'https://anmshpndy.com/')) errors.push('Person JSON-LD without the shared portfolio @id and url');
if (!/class="case-byline">Case written by <a href="https:\/\/anmshpndy\.com\/" rel="author">/.test(caseHtml)) errors.push(`${SAMPLE_SLUG}: no "Case written by" line linking the portfolio`);
const orgs = extractJsonLd(hubHtml).flat().flatMap((s) => [s, s.publisher]).filter((n) => n?.['@type'] === 'Organization');
if (!orgs.length || orgs.some((n) => !n.contactPoint?.url)) errors.push('hub: Organization JSON-LD without a contactPoint');
const contactText = readHtml('contact/index.html').replace(/<(script|style)[\s\S]*?<\/\1>|<[^>]+>/g, ' ').replace(/\s+/g, ' ');
if (contactText.length < 500) errors.push(`contact page: ${contactText.length} characters of text, agents want 500`);
const chapterHtml = readHtml('book/01-debounce-throttle/index.html');
const chapter = extractJsonLd(chapterHtml).flat().find((s) => s.learningResourceType === 'Book chapter');
if (!chapter || chapter.author?.['@id'] !== 'https://anmshpndy.com/#person' || !/^https:\/\/github\.com\//.test(chapter.isBasedOn?.codeRepository || '') || chapter.isPartOf?.['@type'] !== 'Book') errors.push('book chapter: LearningResource missing, or without author id, code repository or Book');
if (!chapterHtml.includes('type="text/markdown" href="https://frontendcasebook.com/book/01-debounce-throttle/index.md"')) errors.push('book chapter: no Markdown alternate link');
const chapterMd = readFileSync(path.join(DEPLOY, 'book/01-debounce-throttle/index.md'), 'utf8');
if (!chapterMd.startsWith('# 01. ') || chapterMd.includes('<figure')) errors.push('book chapter Markdown: missing title or raw HTML figures');
for (const p of ['challenges', 'checks', 'comparisons', 'diagrams']) {
  if (!readHtml(`book/${p}/index.html`).includes(`type="text/markdown" href="https://frontendcasebook.com/book/${p}/index.md"`)) errors.push(`book/${p}: no Markdown alternate link`);
}
const llms = readFileSync(path.join(DEPLOY, 'llms.txt'), 'utf8');
if (!/^## When to use this/m.test(llms)) errors.push('llms.txt: no "When to use this" section');
if (!/^## If the problem looks like this\n\n- /m.test(llms)) errors.push('llms.txt: no symptom list');
const feed = readFileSync(path.join(DEPLOY, 'feed.xml'), 'utf8');
if (/<(managingEditor|webMaster)>(?![^<]*@)/.test(feed)) errors.push('feed.xml: managingEditor or webMaster must be an email address (RSS 2.0)');
const descs = new Map();
for (const dir of readdirSync(path.join(DEPLOY, 'book'), { withFileTypes: true })) {
  const f = path.join(DEPLOY, 'book', dir.name, 'index.html');
  if (!dir.isDirectory() || !/^\d/.test(dir.name) || !existsSync(f)) continue;
  const d = readFileSync(f, 'utf8').match(/<meta name="description" content="([^"]*)"/)?.[1] || '';
  if (d.length < 50 || d.includes('&amp;#')) errors.push(`book/${dir.name}: description missing, short or double-escaped`);
  if (descs.has(d)) errors.push(`book/${dir.name}: same description as ${descs.get(d)}`);
  descs.set(d, dir.name);
}

if (errors.length) {
  console.error('SEO structured data check FAILED:');
  errors.forEach((e) => console.error('  ✗', e));
  process.exit(1);
}
console.log('OK: JSON-LD schemas valid — WebSite, ItemList, LearningResource, BreadcrumbList, account noindex, open robots.txt, folder links, agent checks');
