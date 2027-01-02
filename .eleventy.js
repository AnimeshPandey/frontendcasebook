const fs = require('fs');
const syntaxHighlight = require('@11ty/eleventy-plugin-syntaxhighlight');
const { addHeadingIds, toc, readingMinutes } = require('./lib/article-headings');
const { demoFirst } = require('./lib/demo-first');
const { stripBalancedToneBlocks, caseMarkdown } = require('./lib/case-markdown');
const tokens = require('./lib/tokens');
const components = require('./lib/components');
const caseSource = require('./lib/case-source');
const { chaptersForCase } = require('./lib/fdm-links');
const { loadPractice } = require('./lib/challenges');
const path = require('path');
const nunjucks = require('nunjucks');
const site = require('./src/_data/site.json');
const manifest = require('./src/_data/manifest.json');
const libraryEntries = require('./src/_data/library-entries.json');
const hubFacets = require('./src/_data/hub-facets.json');
const hubIndex = require('./src/_data/hub-index.json');
const caseyHub = require('./src/_data/casey-hub.json');
const caseyLibrary = require('./src/_data/casey-library.json');
const companionLines = require('./src/_data/companion-lines.json');
const hubLiveCases = require('./src/_data/hub-live-cases.json');
const mvpQuality = require('./src/_data/mvp-quality.json');
const guideLines = require('./src/_data/guide-lines.json');
const mvpReferences = require('./src/_data/mvp-references.json');
const { liveCases, liveCaseCount, caseNav, companionIndex, nextWave, hubGridCases } = require('./lib/case-navigation');
const { lastCommitDate } = require('./lib/git-dates');
const releaseLog = require('./lib/releases-log');
const { lastChecked, fromChecks, gitCorrections } = require('./lib/corrections');
const { caseyAside } = require('./lib/casey-aside');
const { keepAsset } = require('./lib/live-voice');
const { trackPaths, takeaways, agentPath } = require('./lib/track-paths');

const tally = (key) => libraryEntries.reduce((n, e) => {
  [].concat(e[key] || []).forEach((k) => n.set(k, (n.get(k) || 0) + 1));
  return n;
}, new Map());
const byCategory = tally('categories');
const byCompany = tally('companySlug');
hubFacets.categories.forEach((c) => { c.count = byCategory.get(c.id) || 0; });
hubFacets.companies.forEach((c) => { c.count = byCompany.get(c.slug) || 0; });

/* Stamp each library entry with its real 1-based position in libraryEntries'
   canonical order, once, on the shared object — so the reading-card catalog
   number is always this entry's true global position no matter which
   page/sort order the card is rendered under (e.g. the company page renders
   a filtered + re-sorted subset that still holds references to these same
   entry objects). Deliberately keyed by array position, not slug: the source
   data has at least one genuine duplicate/truncated slug (two distinct
   Financial Times articles both slugify to
   "financial-times-improving-the-cache-performance-of-the-polyf"), which
   would collide in a slug-keyed lookup. */
libraryEntries.forEach((entry, i) => {
  entry.catalogNo = i + 1;
});

/* Stamp each company facet with the real published-year span of its
   library entries (min/max of entry.publishedYear across that company's
   articles) — a real, build-time-derived fact about the company's coverage
   in this library, not a fabricated figure. Mutates the same hubFacets.companies
   objects that company-detail.njk's pagination iterates over, so both the
   companies index and each company's detail page read from one computed
   value. */
const companyYearSpans = {};
libraryEntries.forEach((entry) => {
  if (!entry.companySlug || !entry.publishedYear) return;
  const span = companyYearSpans[entry.companySlug];
  if (!span) {
    companyYearSpans[entry.companySlug] = { minYear: entry.publishedYear, maxYear: entry.publishedYear };
  } else {
    if (entry.publishedYear < span.minYear) span.minYear = entry.publishedYear;
    if (entry.publishedYear > span.maxYear) span.maxYear = entry.publishedYear;
  }
});
hubFacets.companies.forEach((company) => {
  const span = companyYearSpans[company.slug];
  if (span) {
    company.minYear = span.minYear;
    company.maxYear = span.maxYear;
  }
});

// The A to Z bar on the companies page links only letters that have a company.
hubFacets.initials = [...new Set(hubFacets.companies.map((c) => c.name[0].toUpperCase()))];

/* Real "most-covered companies" ranking (design-backlog idea #36) and
   coverage-span outlier (idea #37) — both derived from the same per-company
   `count`/`minYear`/`maxYear` facts already stamped onto hubFacets.companies
   above, not a separately hand-picked list. Top 5 by article count, and the
   single company with the widest real publishedYear span (ties broken by
   earliest minYear, then name, so the result is deterministic). */
const mostCoveredCompanies = hubFacets.companies
  .slice()
  .sort((a, b) => b.count - a.count)
  .slice(0, 5);

let widestCoverageCompany = null;
hubFacets.companies.forEach((company) => {
  if (company.minYear == null || company.maxYear == null) return;
  const span = company.maxYear - company.minYear;
  if (
    !widestCoverageCompany ||
    span > widestCoverageCompany.span ||
    (span === widestCoverageCompany.span && company.minYear < widestCoverageCompany.minYear) ||
    (span === widestCoverageCompany.span &&
      company.minYear === widestCoverageCompany.minYear &&
      company.name < widestCoverageCompany.name)
  ) {
    widestCoverageCompany = {
      name: company.name,
      slug: company.slug,
      minYear: company.minYear,
      maxYear: company.maxYear,
      span: span,
    };
  }
});

/* Real per-year article counts across the whole reading library
   (design-backlog idea #31) — a plain tally of libraryEntries.publishedYear,
   sorted ascending, used to render a real (not illustrative) per-year
   coverage bar on the library page. */
const libraryYearCounts = {};
libraryEntries.forEach((entry) => {
  if (!entry.publishedYear) return;
  libraryYearCounts[entry.publishedYear] = (libraryYearCounts[entry.publishedYear] || 0) + 1;
});
const libraryYearCoverage = Object.keys(libraryYearCounts)
  .map((y) => ({ year: Number(y), count: libraryYearCounts[y] }))
  .sort((a, b) => a.year - b.year);
const libraryYearCoverageMax = libraryYearCoverage.reduce((m, y) => Math.max(m, y.count), 0);

/* Real clusterId-based "similar articles" grouping (design-backlog idea
   #32). library-entries.json's clusterId groups entries into 24 real
   clusters, but they're wildly uneven — one cluster (C25) alone holds 335
   of the 779 entries (43%), clearly a catch-all/uncategorized bucket rather
   than a genuine similarity signal. Showing "334 similar articles" would be
   noise, not a fact a reader can use, so siblings are only computed for
   clusters in a size band that plausibly means "genuinely related"
   (2–40 entries) — below that there's nothing to relate to, above it the
   grouping stops being meaningful. Capped at 4 siblings per entry so the
   card stays a card, not a second list. */
const MIN_MEANINGFUL_CLUSTER = 2;
const MAX_MEANINGFUL_CLUSTER = 40;
const MAX_SIBLINGS_SHOWN = 4;
const entriesByCluster = {};
libraryEntries.forEach((entry) => {
  if (!entry.clusterId) return;
  (entriesByCluster[entry.clusterId] = entriesByCluster[entry.clusterId] || []).push(entry);
});
libraryEntries.forEach((entry) => {
  const siblings = entry.clusterId ? entriesByCluster[entry.clusterId] : null;
  if (!siblings || siblings.length < MIN_MEANINGFUL_CLUSTER || siblings.length > MAX_MEANINGFUL_CLUSTER) {
    return;
  }
  entry.clusterSiblings = siblings
    .filter((other) => other !== entry)
    .slice(0, MAX_SIBLINGS_SHOWN)
    .map((other) => ({ title: other.title, primaryUrl: other.linkStatus === 'archived' ? other.archiveUrl : other.primaryUrl }));
  entry.clusterSize = siblings.length;
});

/* Compute a real, build-time reading-time figure for every live case, from
   that case's actual chapter prose — replacing two independent hand-typed
   numbers: manifest.json's `readMin` (a flat 10 for all 229 cases, live or
   not) shown on the hub card, and each case's own front-matter `readMin`
   (varies per case but is still a guess) shown on the case cover. Same bug
   class PR #17 fixed for portfolio articles ("18 min read" that drifted
   from the real prose), computed once here and read by both surfaces so
   they can't drift from each other.

   Only the default tone's prose is counted (all 31 live cases render all
   three tones — junior/mid/staff — into the DOM simultaneously and toggle
   visibility client-side; counting all three would overcount by ~3x
   relative to what a reader on one tone actually reads). All 31 cases
   currently set defaultTone: "junior". */

function countRealWords(rawTemplateSource) {
  const text = String(rawTemplateSource || '')
    .replace(/\{#[\s\S]*?#\}/g, ' ') // nunjucks comments
    .replace(/\{\{[\s\S]*?\}\}/g, ' ') // nunjucks output tags
    .replace(/\{%[\s\S]*?%\}/g, ' ') // nunjucks logic tags
    .replace(/<[^>]*>/g, ' '); // html tags
  return (text.match(/\S+/g) || []).length;
}

const caseReadingStats = {};
/* Real per-case "last updated" date (design-backlog idea #27), read from
   this case's own index.njk git history rather than hand-typed. Idea #11
   ("git-blame code-verified date") was folded into this one instead of
   shipped separately: it only applies to the single case with a runnable
   code sample (url-as-source-of-truth), and a file-level git date can't
   distinguish "the code changed" from "the prose changed" within the same
   file — it would be the identical date as this stamp, not a distinct fact. */
const caseLastUpdated = {};
liveCases.forEach((c) => {
  const filePath = caseSource.caseFile(c.slug);
  const raw = filePath && caseSource.caseHtml(c.slug);
  if (!raw) return; // no source file — leave the hand-typed readMin as a fallback
  const body = raw.replace(/^---[\s\S]*?---\s*/, ''); // drop front matter
  const tone = c.defaultTone || 'junior';
  const allTones = ['junior', 'mid', 'staff'];
  const otherTones = allTones.filter((t) => t !== tone);
  const onlyDefaultTone = stripBalancedToneBlocks(body, otherTones);
  const words = countRealWords(onlyDefaultTone);
  const minutes = Math.max(1, Math.ceil(words / 200));
  caseReadingStats[c.slug] = { words: words, minutes: minutes };

  /* Per-tone reading-time delta (design-backlog idea #29) — same word-count
     machinery, run once per tone instead of only the default, so switching
     the reading-level control can show that tone's own real minutes rather
     than reusing the default tone's number for all three. */
  const byTone = {};
  allTones.forEach((t) => {
    const stripped = stripBalancedToneBlocks(body, allTones.filter((other) => other !== t));
    const w = countRealWords(stripped);
    byTone[t] = { words: w, minutes: Math.max(1, Math.ceil(w / 200)) };
  });
  caseReadingStats[c.slug].byTone = byTone;

  const changed = lastCommitDate(filePath);
  caseLastUpdated[c.slug] = changed && changed > String(c.publishedAt || '').slice(0, 10) ? changed : null;
});
/* Deliberately NOT mutating `c.readMin` on the manifest case object here:
   Eleventy's automatic `_data/manifest.json` loading parses that file
   independently of this module's own `require('./src/_data/manifest.json')`
   above — they are two distinct objects, not a shared require-cache
   reference (unlike hubFacets/libraryEntries, which templates only ever see
   via this file's explicit addGlobalData registration, never Eleventy's
   auto-loading, so there's no second copy to drift from). Mutating this
   copy would silently do nothing to what index.njk reads. Templates look up
   caseReadingStats[slug] directly instead — see index.njk and
   case-layout.njk. */

/* Per-track live/planned counts (design-backlog: roadmap progress chart) —
   computed once from manifest.cases so the /about/ progress section can
   never drift the way a hand-typed case count already has (see BRANDING.md
   decision log, 2026-07-19: three docs and the GitHub profile README all
   said "223" after the real count moved to 229). Sorted alphabetically by
   track slug for a stable render order across builds. */
const TRACK_LABEL_OVERRIDES = { css: 'CSS', ux: 'UX', ai: 'AI', dom: 'DOM', cwv: 'CWV', javascript: 'JavaScript' };
function trackLabel(slug) {
  return slug
    .split('-')
    .map((word) => TRACK_LABEL_OVERRIDES[word] || word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
const glossaryId = (term) => term.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const glossary = (() => {
  const own = require('./src/_data/casebook-glossary.json');
  const chapters = new Map(require('./src/_data/fdm/chapters.json').map((c) => [c.slug, c]));
  const terms = new Map();
  const add = (name, def, book, refs = []) => {
    const id = glossaryId(name);
    if ([...terms.values()].some((t) => t.id === id)) throw new Error(`glossary: duplicate term "${name}"`);
    terms.set(name, { id, name, def, book, chapters: refs, cases: [] });
  };
  require('./src/_data/fdm/glossary.json').forEach((g) => {
    const tail = g.def.match(/\s*\((?:every chapter|(?:\[\d{2,3}\]\(\/book\/[^)]+\)(?:,\s*)?)+)\)\s*$/);
    const refs = tail ? [...tail[0].matchAll(/\(\/book\/([^/)]+)\/\)/g)].map((m) => chapters.get(m[1])).filter(Boolean)
      .map((c) => ({ slug: c.slug, num: c.num, title: c.title })) : [];
    add(g.name, tail ? g.def.slice(0, tail.index) : g.def, true, refs);
  });
  Object.entries(own.terms).forEach(([name, def]) => add(name, def, false));
  const byCase = {};
  manifest.cases.forEach((c) => {
    const t = terms.get(own.cases[c.slug]);
    if (!t) throw new Error(`glossary: case ${c.slug} has no term in casebook-glossary.json`);
    byCase[c.slug] = { id: t.id, name: t.name };
    if (c.status === 'live') t.cases.push({ slug: c.slug, title: c.title });
  });
  const key = (t) => t.name.replace(/^[^a-z0-9]+/i, '');
  const sorted = [...terms.values()].filter((t) => t.book || t.cases.length)
    .sort((a, b) => key(a).localeCompare(key(b), 'en', { sensitivity: 'base' }));
  const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({ letter, terms: sorted.filter((t) => key(t)[0].toUpperCase() === letter) }));
  const url = require('./src/_data/site.json').url + 'glossary/';
  const ld = {
    '@context': 'https://schema.org', '@type': 'DefinedTermSet', '@id': url, url,
    name: 'Frontend Casebook glossary',
    hasDefinedTerm: sorted.map((t) => ({
      '@type': 'DefinedTerm', '@id': url + '#' + t.id, name: t.name, url: url + '#' + t.id,
      description: t.def.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`/g, ''), inDefinedTermSet: url,
    })),
  };
  return { count: sorted.length, groups, ld, byCase };
})();
const tracksProgress = (() => {
  const byTrack = {};
  manifest.cases.filter((c) => c.status !== 'merged').forEach((c) => {
    if (!byTrack[c.track]) byTrack[c.track] = { track: c.track, label: trackLabel(c.track), live: 0, total: 0 };
    byTrack[c.track].total += 1;
    if (c.status === 'live') byTrack[c.track].live += 1;
  });
  return Object.values(byTrack).sort((a, b) => a.track.localeCompare(b.track));
})();
const tracksProgressTotals = tracksProgress.reduce(
  (acc, t) => ({ live: acc.live + t.live, total: acc.total + t.total }),
  { live: 0, total: 0 },
);

module.exports = function (eleventyConfig) {
  eleventyConfig.on('eleventy.before', () => tokens.write());
  eleventyConfig.addWatchTarget('./tokens/');
  components.register(eleventyConfig);
  const nunjucksEnvironment = nunjucks.configure(
    [
      path.join(__dirname, 'src/_includes'),
    ],
    {
      autoescape: true,
      throwOnUndefined: false,
      trimBlocks: true,
      lstripBlocks: true,
    }
  );
  eleventyConfig.setLibrary('njk', nunjucksEnvironment);
  /* ── Passthrough ── */
  // Every asset, but Casey's voice only for live cases (lib/live-voice.js).
  eleventyConfig.addPassthroughCopy('src/assets', { filter: keepAsset });
  eleventyConfig.addPassthroughCopy({ public: '/' });
  eleventyConfig.addPassthroughCopy({ 'lib/casebook-auth-core.js': 'assets/js/casebook-auth-core.js' });
  eleventyConfig.addPassthroughCopy({ 'lib/progress-merge.mjs': 'assets/js/progress-merge.js' });
  eleventyConfig.addPassthroughCopy({ 'packages/agent-tape/core.js': 'assets/js/challenges/agent-tape.js' });
  eleventyConfig.addPassthroughCopy({ 'packages/runbox/index.js': 'assets/js/runbox/index.js', 'packages/runbox/worker.js': 'assets/js/runbox/worker.js' });
  eleventyConfig.addPassthroughCopy({ 'src/dsa/lessons': 'assets/js/dsa/lessons' });
  eleventyConfig.addPassthroughCopy({ 'src/dsa/ladder': 'assets/js/dsa/ladder' });
  eleventyConfig.addPassthroughCopy({ 'src/exercises': 'assets/js/exercises' });
  eleventyConfig.addPassthroughCopy({ 'src/sql': 'assets/js/sql-sets' });
  // SQLite's own WebAssembly build, loaded only when a reader runs a query.
  for (const file of ['index.mjs', 'sqlite3-bundler-friendly-CKJF5XEn.mjs', 'sqlite3-worker1-promiser.mjs', 'sqlite3-opfs-async-proxy.js', 'sqlite3.wasm', 'LICENSE.md']) {
    eleventyConfig.addPassthroughCopy({ [`node_modules/@sqlite.org/sqlite-wasm/dist/${file}`]: `assets/js/vendor/sqlite/${file}` });
  }
  eleventyConfig.addPassthroughCopy({ 'src/cases/**/images': 'cases' });
  eleventyConfig.addPassthroughCopy('src/cases/**/casey.json');
  eleventyConfig.addPassthroughCopy({ 'tests/fixtures/tools': 'tools/samples' });

  for (const dir of ['starter', 'solutions', 'stages', 'practice']) eleventyConfig.ignores.add(`src/challenges/*/${dir}/**`);
  // A machine coding round's files are data for src/_data/machineCoding.js, not pages.
  eleventyConfig.ignores.add('src/machine-coding/**');
  eleventyConfig.addWatchTarget('src/machine-coding/');
  eleventyConfig.ignores.add('src/assets/casey/**/*.md');
  eleventyConfig.ignores.add('src/cases/*/fix/**');
  eleventyConfig.ignores.add('src/drills/*/files/**');
  if (!site.support?.checkoutUrl) eleventyConfig.ignores.add('src/support.njk'); // the page exists only once there is something to buy

  /* ── Global data ── */
  eleventyConfig.addFilter('trackLabel', trackLabel);
  // The menu item to mark: the longest one the address sits under, else the page's navActive.
  eleventyConfig.addFilter('navCurrent', (url, active, groups) => {
    const under = groups.flatMap((g) => g.items)
      .filter((item) => String(url).startsWith(item.href))
      .sort((a, b) => b.href.length - a.href.length)[0];
    return under ? under.key : active || '';
  });
  eleventyConfig.addFilter('num', (n) => Number(n).toLocaleString('en-US'));
  eleventyConfig.addFilter('caseCitations', (slug) => {
    const seen = new Map();
    for (const tone of ['junior', 'mid', 'staff']) {
      for (const html of (mvpReferences[slug] || {})[tone] || []) {
        const m = html.match(/href="([^"]+)"[^>]*>([^<]+)</);
        if (m && !seen.has(m[1])) seen.set(m[1], { '@type': 'CreativeWork', name: m[2].replace(/&(lt|gt|quot|#39|amp);/g, (e, k) => ({ lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' })[k]).trim(), url: m[1] });
      }
    }
    return [...seen.values()];
  });
  eleventyConfig.addFilter('chapterMarkdown', (body) =>
    body.replace(/<figure class="book-diagram"><a href="([^"]+)"><img [^>]*alt="([^"]*)"[^>]*><\/a><\/figure>/g, (m, href, alt) =>
      `![${alt.replace(/&amp;/g, '&').replace(/ \(opens full size\)$/, '')}](${require('./src/_data/site.json').origin}${href})`)
  );
  eleventyConfig.addGlobalData('tracksProgress', tracksProgress);
  eleventyConfig.addGlobalData('trackPaths', trackPaths());
  eleventyConfig.addGlobalData('planTracks', Object.entries(trackPaths()).map(([id, list]) => ({
    id, label: trackLabel(id), cases: list.map((e) => ({ slug: e.case.slug, title: e.case.title })),
  })));
  eleventyConfig.addFilter('takeaways', takeaways);
  // What the two week planner can add to a day: guides that name a case, and the mock design rounds.
  eleventyConfig.addFilter('planExtras', (guides, rounds) => ({
    guides: (guides || [])
      .filter((g) => ['frontend', 'system-design', 'coding'].includes(g.data.area) && (g.data.cases || []).length)
      .map((g) => ({ title: g.data.title, href: g.url, cases: g.data.cases })),
    rounds: (rounds || []).map((r) => ({ title: r.title, href: `/book/rounds/${r.slug}/` })),
  }));
  eleventyConfig.addGlobalData('agentPath', agentPath());
  eleventyConfig.addGlobalData('tracksProgressTotals', tracksProgressTotals);
  eleventyConfig.addGlobalData('caseReadingStats', caseReadingStats);
  eleventyConfig.addGlobalData('libraryEntries', libraryEntries);
  eleventyConfig.addGlobalData('hubFacets', hubFacets);
  eleventyConfig.addGlobalData('glossary', glossary);
  eleventyConfig.addFilter('glossaryTerm', (slug) => glossary.byCase[slug]);
  eleventyConfig.addGlobalData('hubIndex', hubIndex);
  eleventyConfig.addGlobalData('caseyHub', caseyHub);
  eleventyConfig.addGlobalData('caseyLibrary', caseyLibrary);
  eleventyConfig.addGlobalData('companionLines', companionLines);
  eleventyConfig.addGlobalData('hubLiveCases', hubLiveCases);
  eleventyConfig.addGlobalData('mvpQuality', mvpQuality);
  eleventyConfig.addGlobalData('guideLines', guideLines);
  eleventyConfig.addGlobalData('liveCases', liveCases);
  eleventyConfig.addGlobalData('liveCaseCount', liveCaseCount);
  eleventyConfig.addGlobalData('hubGridCases', hubGridCases);
  eleventyConfig.addGlobalData('mvpReferences', mvpReferences);
  eleventyConfig.addGlobalData('caseLastUpdated', caseLastUpdated);
  const checks = require('./src/_data/checks.json');
  eleventyConfig.addGlobalData('caseChecked', lastChecked(checks));
  eleventyConfig.addGlobalData('correctionLog', { checks: fromChecks(require('./src/_data/corrections.json'), checks), git: gitCorrections() });
  eleventyConfig.addGlobalData('mostCoveredCompanies', mostCoveredCompanies);
  eleventyConfig.addGlobalData('widestCoverageCompany', widestCoverageCompany);
  eleventyConfig.addGlobalData('libraryYearCoverage', libraryYearCoverage);
  eleventyConfig.addGlobalData('libraryYearCoverageMax', libraryYearCoverageMax);
  // Real "next wave" roadmap teaser (design-backlog idea #3) — the lowest
  // not-yet-live wave number and its real count, computed from manifest.json
  // itself so it can't drift from the actual case pipeline (lib/case-navigation.js).
  eleventyConfig.addGlobalData('nextWave', nextWave);
  eleventyConfig.addGlobalData('hubCaseTitles', () => {
    const titles = {};
    manifest.cases.forEach((c) => {
      titles[c.slug] = c.title;
    });
    return titles;
  });

  eleventyConfig.addFilter('caseNav', caseNav);
  eleventyConfig.addFilter('companionIndex', companionIndex);

  /* ── Collections ── */
  eleventyConfig.addPlugin(syntaxHighlight, { preAttributes: { tabindex: 0 } });
  /* The highlighter passes ```text blocks through untouched, so markup shown as output
     would run as markup. Escape those blocks before it sees them. */
  eleventyConfig.amendLibrary('md', (md) => md.core.ruler.push('escape_plain_code', (state) => {
    for (const token of state.tokens) {
      if (token.type === 'fence' && /^text(\/|\s|$)/.test(token.info.trim())) token.content = md.utils.escapeHtml(token.content);
    }
  }));
  eleventyConfig.addFilter('highlightCode', (code, file) => syntaxHighlight.pairedShortcode(code.trim(), file.split('.').pop()));
  eleventyConfig.addFilter('srcFile', (file) => fs.readFileSync(path.join(__dirname, 'src', file), 'utf8'));
  // A runnable "fix it yourself" block; practice.js turns it into an editor when asked.
  eleventyConfig.addShortcode('practice', (dir, id) => {
    const rung = loadPractice(dir).rungs[id];
    if (!rung) throw new Error(`No practice "${id}" in ${dir}`);
    const url = eleventyConfig.getFilter('url');
    return `<div class="ch-practice" data-practice>
<script type="application/json" data-practice-data>${JSON.stringify(rung).replace(/</g, '\\u003c')}</script>
<div data-practice-code>${syntaxHighlight.pairedShortcode(rung.files[rung.edit].trim(), rung.edit.split('.').pop())}</div>
<div class="ch-row ch-js-only"><button type="button" class="btn btn--ghost" data-practice-open>Try it here</button><p class="ch-quiet" data-practice-note role="status"></p></div>
</div><script>document.documentElement.classList.add('ch-js');</script><script type="module" src="${url('/assets/js/challenges/practice.js')}"></script>`;
  });
  let md;
  eleventyConfig.amendLibrary('md', (lib) => { md = caseSource.codeFences(lib); });
  eleventyConfig.addPairedShortcode('casey', (content, kind) => caseyAside(md, content, kind));
  eleventyConfig.addFilter('liveCasesBySlug', (slugs) =>
    (slugs || []).map((s) => manifest.cases.find((c) => c.slug === s)).filter((c) => c && c.status === 'live')
  );
  eleventyConfig.addFilter('absoluteSrc', (html) => String(html || '').replaceAll('src="/', `src="${site.origin}/`));
  eleventyConfig.addCollection('guides', (api) =>
    api.getFilteredByGlob('./src/guides/*/*.md')
      .sort((a, b) => (a.data.order || 99) - (b.data.order || 99) || a.data.title.localeCompare(b.data.title))
  );
  eleventyConfig.addCollection('drills', (api) =>
    api.getFilteredByGlob('./src/drills/*/index.md').sort((x, y) => x.data.order - y.data.order)
  );
  eleventyConfig.addFilter('topicMap', (guides, drills) => require('./lib/topic-map.js').topicMap(
    (guides || []).map((g) => ({ slug: g.page.fileSlug, area: g.data.area, title: g.data.title, url: g.url })),
    (drills || []).map((d) => ({ slug: d.page.fileSlug, topic: d.data.topic, title: d.data.title, url: d.url })),
  ));
  eleventyConfig.addFilter('inTopic', (drills, topic) => (drills || []).filter((d) => d.data.topic === topic));
  eleventyConfig.addCollection('writing', (api) =>
    api.getFilteredByGlob('./src/writing/*/index.md').sort((a, b) => b.date - a.date)
  );
  eleventyConfig.addFilter('headingIds', addHeadingIds);
  eleventyConfig.addFilter('guideQuestions', (guides) => require('./lib/guide-questions.js').byGuide(guides));
  eleventyConfig.addFilter('toc', toc);
  eleventyConfig.addFilter('demoFirst', demoFirst);
  eleventyConfig.addFilter('readingMinutes', readingMinutes);
  /* A guide's level is whatever levels its own interview questions carry. */
  eleventyConfig.addFilter('levelRange', (html) => {
    const found = ['junior', 'mid', 'senior', 'staff'].filter((l) => String(html).includes(`(${l})</h3>`));
    return found.length > 1 ? `${found[0]} to ${found[found.length - 1]}` : found[0] || '';
  });
  eleventyConfig.addFilter('isoDate', (d) => new Date(d).toISOString());
  eleventyConfig.addFilter('caseMarkdown', (c) =>
    caseMarkdown(caseSource.caseHtml(c.slug), c.defaultTone || 'junior')
  );
  eleventyConfig.addFilter('markdownSource', (inputPath) =>
    fs.readFileSync(inputPath, 'utf8').replace(/^---[\s\S]*?---\s*/, '')
  );

  /* The release notes: the Casebook's own changes, as JSON for the page and as HTML for readers without scripts. */
  eleventyConfig.addNunjucksAsyncFilter('releaseLog', async (commits, pages, cases, as, done) => {
    try {
      const { kind, byDay, renderDays, renderNew } = await import('./src/assets/js/releases.mjs');
      const prefix = (site.pathPrefix || '/').replace(/\/$/, '');
      const items = releaseLog.log({ commits, pages: pages.map((p) => ({ url: p.url, inputPath: p.inputPath, data: p.data })), cases, kind, url: (u) => prefix + u });
      if (as === 'json') return done(null, JSON.stringify({ built: new Date().toISOString(), items }));
      if (as === 'new') return done(null, renderNew([...byDay(items.filter((e) => e.pages.length), (at) => at.slice(0, 10))].slice(0, 7)));
      const days = [...byDay(items.filter((e) => e.kind === 'new' || e.kind === 'fixed'), (at) => at.slice(0, 10))].slice(0, 3);
      return done(null, renderDays(days, { on: new Set(['new', 'fixed']) }));
    } catch (error) {
      return done(error);
    }
  });

  eleventyConfig.addCollection('liveCases', () =>
    manifest.cases.filter((c) => c.status === 'live')
  );

  /* ── Filters ── */

  /* Escape < for JSON-LD inline scripts */
  const pageSchemaLib = require('./lib/page-schema');
  const lintDir = path.join(__dirname, 'packages/eslint-plugin-casebook');
  const caseRules = {};
  for (const f of fs.readdirSync(path.join(lintDir, 'rules'))) {
    const m = fs.readFileSync(path.join(lintDir, 'rules', f), 'utf8').match(/meta\('([a-z0-9-]+)'/);
    if (m) (caseRules[m[1]] ||= []).push(`@frontendcasebook/${f.replace(/\.js$/, '')}`);
  }
  for (const [, rule, slug] of fs.readFileSync(path.join(lintDir, 'stylelint/index.js'), 'utf8').matchAll(/rule\('([a-z0-9-]+)', '([a-z0-9-]+)'/g)) (caseRules[slug] ||= []).push(`@frontendcasebook/${rule}`);
  eleventyConfig.addGlobalData('caseRules', caseRules);
  eleventyConfig.addFilter('pageSchema', pageSchemaLib.pageSchema);
  eleventyConfig.addFilter('pageOg', pageSchemaLib.pageOg);
  eleventyConfig.addFilter('breadcrumb', pageSchemaLib.breadcrumb);
  eleventyConfig.addFilter('sitemapExtras', pageSchemaLib.sitemapExtras);
  eleventyConfig.addFilter('jsonLd', (obj) =>
    JSON.stringify(obj).replace(/</g, '\\u003c')
  );

  const TAKEAWAY = '<section class="case-chapter" data-chapter="takeaway"';
  eleventyConfig.addFilter('withReferences', (html, refs) =>
    html.includes(TAKEAWAY) ? html.replace(TAKEAWAY, `${refs}\n${TAKEAWAY}`) : html + refs);

  /* A case's own related list, topped up to three with its closest live cases */
  eleventyConfig.addFilter('relatedLinks', (own, closest, cases) => {
    const bySlug = new Map(cases.map((c) => [c.slug, c]));
    const picked = [...(own || [])];
    for (const slug of closest || []) {
      if (picked.length < 3 && !picked.some((r) => r.slug === slug)) picked.push({ slug });
    }
    return picked.map(({ slug }) => {
      const entry = bySlug.get(slug);
      return { slug, title: entry ? entry.title : slug, live: Boolean(entry && entry.status === 'live') };
    });
  });

  /* Format ISO date as human-readable */
  eleventyConfig.addFilter('readableDate', (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  });

  eleventyConfig.addFilter('inArea', (guides, area) => (guides || []).filter((g) => g.data.area === area));
  /* The guides before and after this one, in the order its area page lists them. */
  eleventyConfig.addFilter('aroundGuide', (guides, area, url) => {
    const list = (guides || []).filter((g) => g.data.area === area);
    const at = list.findIndex((g) => g.url === url);
    return at < 0 ? {} : { prev: list[at - 1], next: list[at + 1] };
  });
  /* The other direction: a case page lists the guides whose front matter names it. */
  eleventyConfig.addFilter('guidesForCase', (guides, slug) => (guides || []).filter((g) => (g.data.cases || []).includes(slug)));
  /* A chapter page lists the guides whose front matter names it under `book`. */
  eleventyConfig.addFilter('guidesForChapter', (guides, slug) => (guides || []).filter((g) => (g.data.book || []).includes(slug)));
  eleventyConfig.addFilter('guidesLinkingTo', (guides, ref, listed) =>
    (guides || []).filter((g) => (g.data.related || []).includes(ref) && !(listed || []).includes(`${g.data.area}/${g.page.fileSlug}`)));
  // Reading time of a rendered page, at the 200 words a minute the cases use.
  eleventyConfig.addFilter('readMinutes', (html) => Math.max(1, Math.ceil(String(html || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 200)));

  /* Format ISO date as RFC 2822 for RSS */
  eleventyConfig.addFilter('rssDate', (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toUTCString();
  });

  /* Absolute URL helper */
  eleventyConfig.addFilter('absoluteUrl', (path, base) => {
    try {
      return new URL(path, base).href;
    } catch (e) {
      return base + path;
    }
  });

  /* Zero-pad a number for the case-file "No." stamp (e.g. 7 -> "007") */
  eleventyConfig.addFilter('pad3', (n) => String(n).padStart(3, '0'));
  eleventyConfig.addFilter('caseDemo', (slug) => {
    const src = caseSource.caseHtml(slug);
    const m = src.match(/<section class="case-demo"[\s\S]*?<\/section>/);
    if (!m) throw new Error(`caseDemo: no demo in ${slug}`);
    return m[0].replace(/ id="demo-viewport"/, '');
  });
  eleventyConfig.addFilter('benchDemo', (slug) => eleventyConfig.getFilter('caseDemo')(slug)
    .replace('class="case-demo"', 'class="case-demo" data-start="broken"')
    .replace('class="case-demo__state-label"', 'class="case-demo__state-label visually-hidden"'));
  eleventyConfig.addFilter('firstBench', (cases) => (cases.find((c) =>
    /<section class="case-demo"[\s\S]*?data-demo-state="broken"[\s\S]*?<\/section>/.test(caseSource.caseHtml(c.slug))) || {}).slug || '');

  const fdmMd = require('markdown-it')({ html: true });
  const fdmData = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, 'src/_data/fdm', f), 'utf8'));
  const fdmChapters = fdmData('chapters.json');
  const fdmConcepts = fdmData('concepts.json');
  const bookLinks = new Map(manifest.cases.map((c) => [c.slug, chaptersForCase(c, fdmConcepts, fdmChapters)]));
  // An empty top-left header means the first column labels each row.
  const rowHeaders = (html) => html.replace(/<thead>\n<tr>\n<th><\/th>([\s\S]*?)<\/table>/g, (m, rest) =>
    '<thead>\n<tr>\n<td></td>' + rest.replace(/<tr>\n<td>([\s\S]*?)<\/td>/g, '<tr>\n<th scope="row">$1</th>') + '</table>');
  // GitHub's heading ids, so the book's README anchors land.
  const headingIds = (html) => {
    const seen = new Map();
    return html.replace(/<h([1-6])>([\s\S]*?)<\/h\1>/g, (m, n, inner) => {
      const base = inner.replace(/<[^>]+>|&[a-z0-9#]+;/gi, '').toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
      const k = seen.get(base) || 0;
      seen.set(base, k + 1);
      return `<h${n} id="${k ? `${base}-${k}` : base}">${inner}</h${n}>`;
    });
  };
  eleventyConfig.addFilter('fdmMarkdown', (s) => headingIds(rowHeaders(fdmMd.render(String(s || '')))).replace(/<table>/g, '<table tabindex="0">').replace(/<em>(Hint|Follow-up):<\/em>/g, '<span class="book-label">$1:</span>'));
  eleventyConfig.addFilter('fdmBookLinks', (s) => String(s || '').replace(/https:\/\/github\.com\/AnimeshPandey\/frontend-design-mastery\/tree\/[^/]+\/chapters\/part-\d+\/([a-z0-9-]+)\//g, (u, slug) => (fdmChapters.some((c) => c.slug === slug) ? `${site.url}book/${slug}/` : u)));
  eleventyConfig.addFilter('fdmInline', (s) => fdmMd.renderInline(String(s || '')));
  eleventyConfig.addFilter('metaText', (s, max = 160) => {
    const t = String(s || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*_]/g, '').replace(/\s+/g, ' ').trim();
    if (t.length <= max) return t;
    const fit = t.slice(0, max + 1).match(/^.*[.!?](?=\s)/);
    return fit && fit[0].length >= 60 ? fit[0] : t.slice(0, t.lastIndexOf(' ', max - 1)).replace(/[,;:]$/, '') + '…';
  });
  eleventyConfig.addFilter('chapterLede', (ch) => {
    if ((ch.summary || '').length >= 50) return ch.summary;
    const m = ch.body.match(/## The problem\s+([\s\S]*?)(?:\n\n|$)/);
    return m ? m[1] : ch.summary;
  });
  eleventyConfig.addFilter('bookChaptersFor', (slug) => bookLinks.get(slug) || []);
  eleventyConfig.addFilter('bookCasesFor', (num) =>
    manifest.cases.filter((c) => c.status === 'live' && (bookLinks.get(c.slug) || []).some((ch) => ch.num === num)));
  /* A design round names its chapters, so its guides and cases follow from them. */
  eleventyConfig.addFilter('roundReading', (nums, guides) => {
    const chapters = nums.map((n) => fdmChapters.find((c) => c.num === String(n).padStart(2, '0'))).filter(Boolean);
    const unique = (list) => [...new Map(list.map((l) => [l.url, l])).values()];
    const casesFor = eleventyConfig.getFilter('bookCasesFor');
    const found = {
      guides: unique(chapters.flatMap((ch) => (guides || []).filter((g) => (g.data.book || []).includes(ch.slug))
        .map((g) => ({ url: g.url, title: g.data.title })))).slice(0, 3),
      cases: unique(chapters.flatMap((ch) => casesFor(ch.num).slice(0, 2)
        .map((c) => ({ url: `/${c.slug}/`, title: c.title })))).slice(0, 4),
    };
    // The header already numbers the chapters, so they are listed only when there is nothing else to follow.
    const bare = !found.guides.length && !found.cases.length;
    return { ...found, chapters: bare ? chapters.slice(0, 5).map((c) => ({ url: `/book/${c.slug}/`, title: `${c.num} · ${c.title}` })) : [] };
  });
  eleventyConfig.addFilter('bookSection', (body, name) => (String(body).split(/^## /m).find((sec) => sec.startsWith(`${name}\n`)) || '').slice(name.length).trim());
  const fdmDocs = fdmData('docs.json');
  eleventyConfig.addGlobalData('kitPages', [...fdmDocs.kit.templates, ...fdmDocs.kit.adrs]);
  eleventyConfig.addFilter('absLinks', (md) => String(md).replace(/\]\(\//g, `](${require('./src/_data/site.json').origin}/`));
  const fdmLabs = fdmData('labs.json');
  eleventyConfig.addFilter('bookChapter', (num) => fdmChapters.find((c) => c.num === num));
  eleventyConfig.addFilter('labVerdict', (lab) => {
    if (lab.engines !== 'all three') return 'Recorded in Chromium, Firefox and WebKit; the engines differ by design';
    return ['chromium', 'firefox', 'webkit'].every((e) => lab.passed[e] === lab.checks.length) ? 'Passes in Chromium, Firefox and WebKit' : 'Fails in at least one engine';
  });
  eleventyConfig.addFilter('bookLab', (num) => fdmLabs && fdmLabs.labs.find((l) => l.num === num));
  eleventyConfig.addFilter('bookLeadsTo', (num) => fdmChapters.filter((c) => c.buildsOn.includes(num)).map((c) => c.num));
  eleventyConfig.addFilter('bookMapSvg', (chapters) => {
    const col = 56, row = 40, pad = 24, at = {}, seen = {};
    for (const ch of chapters) { const i = (seen[ch.part] = (seen[ch.part] || 0) + 1) - 1; at[ch.num] = [pad + (ch.part - 1) * col, pad + i * row]; }
    const w = pad * 2 + (Math.max(...chapters.map((c) => c.part)) - 1) * col, h = pad * 2 + (Math.max(...Object.values(seen)) - 1) * row;
    const nodes = chapters.map((ch) => {
      const [x, y] = at[ch.num];
      const edges = ch.buildsOn.filter((n) => at[n]).map((n) => { const [x1, y1] = at[n]; return `<path d="M${x1} ${y1}C${(x1 + x) / 2} ${y1} ${(x1 + x) / 2} ${y} ${x} ${y}"/>`; }).join('');
      return `<g class="book-map__node">${edges}<circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 3.5}">${ch.num}</text></g>`;
    }).join('');
    return `<svg class="book-map__svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true" focusable="false">${nodes}</svg>`;
  });
  eleventyConfig.addFilter('chapterByNum', (num) => fdmChapters.find((c) => c.num === String(num).padStart(2, '0')));

  const demoHeights = require('./src/_data/demoHeights.json');
  const embedHeights = require('./src/_data/embedHeights.json');
  // Unmeasured: 500 px over the phone demo fits 223 of 232 measured embeds.
  // Fonts differ by platform: Linux Chromium needed 1.5% more than the Mac measurement.
  eleventyConfig.addFilter('embedHeight', (slug) => Math.ceil(1.05 * (embedHeights[slug] || 500 + ((demoHeights[slug] || [400])[0]))));
  eleventyConfig.addTransform('demo-heights', (content, outputPath) =>
    outputPath && outputPath.endsWith('.html') ? content.replace(/data-demo-slug="([^"]+)"/g, (m, slug) => {
      const h = demoHeights[slug];
      return h ? `${m} style="--dh-n:${h[0] / 16}rem;--dh:${h[1] / 16}rem;--dh-w:${h[2] / 16}rem"` : m;
    }) : content);
  // Code blocks scroll sideways on phones, so keyboards must reach them.
  eleventyConfig.addTransform('focusable-pre', (content, outputPath) =>
    outputPath && outputPath.endsWith('.html') ? content.replace(/<pre(?![^>]*tabindex)(?=[\s>])/g, '<pre tabindex="0"') : content);

  return {
    dir: {
      input: 'src',
      // See site/.eleventy.js for why this env var exists: lets local dev
      // builds escape a synced ~/Documents-style folder without changing
      // the default output path CI and the deploy workflow expect.
      output: process.env.ELEVENTY_OUTPUT_DIR || '_site',
      includes: '_includes',
      data: '_data',
    },
    pathPrefix: site.pathPrefix || '/',
    htmlTemplateEngine: 'njk',
    dataTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
  };
};
