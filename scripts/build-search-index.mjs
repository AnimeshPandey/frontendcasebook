#!/usr/bin/env node
/**
 * build-search-index.mjs — emits src/assets/search-index.json from
 * manifest.json + library-entries.json, so client-side search has a
 * single static file to fetch instead of the raw ~229-case / 779-entry
 * data files (manifest.json alone carries fields no search UI needs —
 * chapters, artPanels, outcomes — the index below is deliberately lean).
 *
 * Deliberately NOT committed to git (see .gitignore) — regenerated on
 * every build from the same two files that are already the source of
 * truth, so it can never drift the way a checked-in snapshot could.
 * Must run BEFORE `npm run build` in cases/, since src/assets/ is
 * passthrough-copied verbatim by Eleventy — see tests/scripts/
 * build-deploy.mjs's ordering.
 *
 * Idea-status cases are included (so search can tell a reader "this
 * topic is planned" rather than staying silent) but carry no `url` —
 * unlike live cases, an idea-status case has no real page, so linking
 * to one would 404.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST_PATH = path.join(ROOT, 'src/_data/manifest.json');
const LIBRARY_PATH = path.join(ROOT, 'src/_data/library-entries.json');
const OUT_PATH = path.join(ROOT, 'src/assets/search-index.json');
const require = createRequire(import.meta.url);
const data = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, `src/_data/${name}.json`), 'utf8'));

// The case page's own one-line description, for the answer shown with the best match.
function aboutCase(slug) {
  const file = path.join(ROOT, 'src/cases', slug, 'index.njk');
  return fs.existsSync(file) ? require('gray-matter')(fs.readFileSync(file, 'utf8')).data.description : undefined;
}

function buildCaseEntries(manifest) {
  const symptoms = data('symptoms');
  const says = new Map(require('../lib/error-messages.json').map((g) => [g.slug, g.says]));
  const aliases = data('searchAliases');
  return manifest.cases.filter((c) => c.status !== 'merged').map((c) => ({
    // Only live cases carry what a reader would search by: a planned page has nothing to open.
    ...(c.status === 'live' && symptoms[c.slug] ? { symptoms: symptoms[c.slug].map((s) => s.text) } : {}),
    ...(c.status === 'live' && says.has(c.slug) ? { errors: says.get(c.slug) } : {}),
    ...(c.status === 'live' && aliases[c.slug] ? { aliases: aliases[c.slug] } : {}),
    ...(c.status === 'live' && aboutCase(c.slug) ? { about: aboutCase(c.slug) } : {}),
    type: 'case',
    slug: c.slug,
    title: c.title,
    track: c.track,
    principle: c.principle,
    tier: c.tier,
    status: c.status,
    url: c.status === 'live' ? `/${c.slug}/` : null,
  }));
}

function buildLibraryEntries(entries) {
  return entries.map((e) => ({
    type: 'library',
    slug: e.slug,
    title: e.title,
    company: e.company,
    track: e.track,
    url: e.frontendcsUrl || e.primaryUrl || null,
    mapsToSlug: e.mapsToSlug || null,
  }));
}

function buildBookEntries() {
  const p = path.join(ROOT, 'src/_data/fdm/chapters.json');
  if (!fs.existsSync(p)) return [];
  const keywords = new Map();
  const concepts = path.join(ROOT, 'src/_data/fdm/concepts.json');
  if (fs.existsSync(concepts)) {
    for (const c of JSON.parse(fs.readFileSync(concepts, 'utf8'))) keywords.set(c.chapter, [...(keywords.get(c.chapter) || []), c.concept]);
  }
  return JSON.parse(fs.readFileSync(p, 'utf8')).map((c) => ({
    ...(keywords.has(c.num) ? { keywords: keywords.get(c.num) } : {}),
    type: 'book',
    slug: c.slug,
    title: `${c.num} · ${c.title}`,
    principle: c.partName,
    part: c.part,
    url: `/book/${c.slug}/`,
  }));
}

function buildGuideEntries() {
  const matter = require('gray-matter');
  const dir = path.join(ROOT, 'src/guides');
  const areas = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'src/_data/guideAreas.json'), 'utf8')).map((a) => [a.id, a.title]));
  return fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.md')).sort().map((f) => {
    const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'));
    const [area, file] = f.split(path.sep);
    const slug = file.replace(/\.md$/, '');
    return { type: 'guide', slug, title: data.title, principle: data.description, track: area, area: areas.get(area), url: `/guides/${area}/${slug}/` };
  });
}

function buildDrillEntries() {
  const matter = require('gray-matter');
  const dir = path.join(ROOT, 'src/drills');
  return fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().map((slug) => {
    const { data } = matter(fs.readFileSync(path.join(dir, slug, 'index.md'), 'utf8'));
    return { type: 'drill', slug, title: data.title, principle: data.description, track: data.topic, url: `/drills/${slug}/` };
  });
}

export function buildIndex() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const library = JSON.parse(fs.readFileSync(LIBRARY_PATH, 'utf8'));
  return {
    cases: buildCaseEntries(manifest),
    library: buildLibraryEntries(library),
    book: buildBookEntries(),
    guides: [...buildGuideEntries(), ...require('../src/_data/maps.js').map((m) => ({ type: 'guide', slug: m.slug, title: m.title, principle: m.description, track: 'overview', area: 'Overview', url: `/maps/${m.slug}/` }))],
    drills: buildDrillEntries(),
    errors: require('../src/_data/toolCases.js').errors,
    synonyms: data('searchSynonyms'),
  };
}

function main() {
  const out = buildIndex();
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out) + '\n');
  const size = Math.round(fs.statSync(OUT_PATH).size / 1024);
  console.log(`✓ Wrote ${OUT_PATH} (${out.cases.length} cases, ${out.library.length} library entries, ${out.book.length} book chapters, ${out.guides.length} guides, ${out.drills.length} drills, ${size} KB)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
