#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { deployRoot } from './deploy-root.mjs';

const require = createRequire(import.meta.url);
const { trackPaths, agentPath } = require('../../lib/track-paths.js');
const { TRACK_ORDER } = require('../../lib/case-navigation.js');
const DEPLOY = deployRoot();
const errors = [];
const read = (p) => {
  const f = path.join(DEPLOY, p);
  if (!fs.existsSync(f)) { errors.push(`missing ${p}`); return ''; }
  return fs.readFileSync(f, 'utf8');
};
const slugsIn = (html) => [...html.matchAll(/data-slug="([^"]+)"/g)].map((m) => m[1]);
const same = (got, want, label) => {
  if (got.join() !== want.join()) errors.push(`${label}: got ${got.join(', ')}; want ${want.join(', ')}`);
};

const paths = trackPaths();
const hub = read('tracks/index.html');
for (const [id, list] of Object.entries(paths)) {
  if (!hub.includes(`href="/tracks/${id}/"`)) errors.push(`/tracks/ does not link ${id}`);
  const want = list.map((e) => e.case.slug);
  same(slugsIn(read(`tracks/${id}/index.html`)), want, `/tracks/${id}/`);
  const sheet = read(`tracks/${id}/cheatsheet/index.html`);
  same([...sheet.matchAll(/id="sheet-([^"]+)"/g)].map((m) => m[1]), want, `/tracks/${id}/cheatsheet/`);
  if ((sheet.match(/<dt>Staff<\/dt><dd>\S/g) || []).length < want.length) errors.push(`/tracks/${id}/cheatsheet/ has an empty level`);
}
if (!hub.includes('href="/agents/"')) errors.push('/tracks/ does not link /agents/');

same(slugsIn(read('agents/index.html')), agentPath().flatMap((s) => s.cases.map((c) => c.slug)), '/agents/');
const agentsHtml = read('agents/index.html');
same([...agentsHtml.matchAll(/data-challenge="([^"]+)"/g)].map((m) => m[1]), agentPath().filter((s) => s.challenge).map((s) => s.challenge.slug), '/agents/ challenges');
for (const s of agentPath()) if (s.challenge && !agentsHtml.includes(`href="${s.challenge.url}"`)) errors.push(`/agents/ does not link ${s.challenge.url}`);

const [first, second] = paths.accessibility;
const caseHtml = read(`${first.case.slug}/index.html`);
if (!caseHtml.includes('href="/tracks/accessibility/"')) errors.push(`${first.case.slug}: case end does not link its track`);
if (!caseHtml.includes(`data-next-slug="${second.case.slug}"`)) errors.push(`${first.case.slug}: next case is not ${second.case.slug}`);

const inOrder = TRACK_ORDER.filter((t) => paths[t]);
inOrder.forEach((id, i) => {
  const last = paths[id].at(-1).case.slug;
  const html = read(`${last}/index.html`);
  const next = paths[inOrder[(i + 1) % inOrder.length]][0].case.slug;
  if (!html.includes(`data-next-slug="${next}"`)) errors.push(`${last}: the end of ${id} does not lead to ${next}`);
  if (!html.includes('That was its last case.')) errors.push(`${last}: the end of ${id} does not say so`);
});

const tracks = JSON.parse(read('data/tracks.json') || '{"tracks":[]}').tracks;
tracks.filter((t) => t.liveCases).forEach((t) => {
  if (t.pathUrl !== `https://frontendcasebook.com/tracks/${t.id}/`) errors.push(`tracks.json ${t.id}: pathUrl ${t.pathUrl}`);
});
if (!read('sitemap.xml').includes('/tracks/accessibility/cheatsheet/</loc>')) errors.push('sitemap has no cheat sheets');

// Search offers these by address, so each page, and each glossary anchor, has to exist.
const glossaryHtml = read('glossary/index.html');
for (const d of JSON.parse(read('assets/search-index.json') || '{}').more || []) {
  const [page, anchor] = d.url.split('#');
  if (!fs.existsSync(path.join(DEPLOY, page, 'index.html'))) errors.push(`search offers ${d.url}, which is not built`);
  else if (anchor && !glossaryHtml.includes(`id="${anchor}"`)) errors.push(`search offers ${d.url}, which has no such anchor`);
}

if (errors.length) {
  console.error(errors.map((e) => `✗ ${e}`).join('\n'));
  process.exit(1);
}
console.log(`✓ ${Object.keys(paths).length} learning paths, their cheat sheets and the agent path match the reading order`);
