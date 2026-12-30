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

// Everything else with its own page or anchor, searched apart from cases so it never pushes one out.
function buildMoreEntries() {
  const matter = require('gray-matter');
  const page = (file) => matter(fs.readFileSync(path.join(ROOT, file), 'utf8')).data;
  // A tool page is one with its own title and folder address: the hub and the files some pages generate are not.
  const tools = fs.readdirSync(path.join(ROOT, 'src/tools')).filter((f) => f.endsWith('.njk')).sort()
    .map((f) => page(`src/tools/${f}`))
    .filter((d) => d.title && /^\/tools\/[a-z0-9-]+\/index\.html$/.test(d.permalink || ''))
    .map((d) => {
      const url = d.permalink.replace('index.html', '');
      return { type: 'tool', slug: url.split('/')[2], title: d.title, principle: d.description, url };
    });
  const posts = fs.readdirSync(path.join(ROOT, 'src/writing'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
    .map((slug) => {
      const d = page(`src/writing/${slug}/index.md`);
      return { type: 'post', slug, title: d.title, principle: d.description, url: `/writing/${slug}/` };
    });
  const practice = [{ type: 'tool', slug: 'interview-questions', title: 'Interview questions', principle: page('src/interview-questions.njk').description, url: '/interview/questions/' }];
  const challenges = require('../src/_data/challengeList.js').map((c) => ({ type: 'challenge', slug: c.slug, title: c.title, principle: c.description, url: c.url }));
  // The same anchor the glossary page builds from a term's name.
  const anchor = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const glossary = data('casebook-glossary');
  const live = new Set(data('manifest').cases.filter((c) => c.status === 'live').map((c) => c.slug));
  const inUse = new Set(Object.entries(glossary.cases).filter(([slug]) => live.has(slug)).map(([, name]) => name));
  const defs = [
    ...data('fdm/glossary').map((g) => [g.name, g.def.replace(/\s*\((?:every chapter|(?:\[\d{2,3}\]\([^)]+\)(?:,\s*)?)+)\)\s*$/, '')]),
    // The glossary page lists a case's term only once the case is live.
    ...Object.entries(glossary.terms).filter(([name]) => inUse.has(name)),
  ];
  const terms = defs.map(([name, def]) => ({
    type: 'term', slug: anchor(name), title: name, principle: def.replace(/\[([^\]]+)\]\([^)]+\)|`/g, '$1').slice(0, 160), url: `/glossary/#${anchor(name)}`,
  }));
  const tapes = require('../src/_data/nastyTapes.js').flatMap((g) => g.tapes.map((t) => ({ type: 'tape', slug: t.file.replace(/\.json$/, ''), title: t.title, principle: t.expect, url: '/tapes/' })));
  const rounds = require('../src/_data/machineCoding.js')().map((r) => ({ type: 'challenge', slug: r.slug, title: r.title, principle: r.summary, url: `/machine-coding/${r.slug}/` }));
  return [...practice, ...tools, ...challenges, ...rounds, ...posts, ...terms, ...tapes];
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
    more: buildMoreEntries(),
    errors: require('../src/_data/toolCases.js').errors,
    synonyms: data('searchSynonyms'),
  };
}

function main() {
  const out = buildIndex();
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(out) + '\n');
  const size = Math.round(fs.statSync(OUT_PATH).size / 1024);
  console.log(`✓ Wrote ${OUT_PATH} (${out.cases.length} cases, ${out.library.length} library entries, ${out.book.length} book chapters, ${out.guides.length} guides, ${out.drills.length} drills, ${out.more.length} other pages and terms, ${size} KB)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
