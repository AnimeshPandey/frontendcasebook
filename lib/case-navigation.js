/**
 * Live-case navigation helpers for Eleventy templates.
 */
const manifest = require('../src/_data/manifest.json');

const liveCases = manifest.cases.filter((c) => c.status === 'live');
let paths;
const loadPaths = () => (paths ||= require('./track-paths').trackPaths());
const trackOrder = (track) => {
  loadPaths();
  const slugs = paths[track].map((e) => e.case.slug);
  return liveCases.filter((c) => c.track === track).sort((a, b) => slugs.indexOf(a.slug) - slugs.indexOf(b.slug));
};
/* The order the tracks are read in: the language, the platform and layout, the
 * framework and what it talks to, then quality, speed, people and AI. At the end
 * of a track, Continue leads to the next one here. A test fails if a track with
 * a live case is missing. */
const TRACK_ORDER = [
  'javascript', 'browser-dom', 'css-layout', 'react', 'state-architecture', 'networking', 'backend', 'security',
  'testing-quality', 'build-tooling', 'performance-cwv', 'animation-motion', 'psychology-perception', 'patterns-ux',
  'accessibility', 'advanced-frontend', 'ai-frontend-integration', 'agentic-ai', 'agent-architecture',
];
const rank = (track) => (TRACK_ORDER.includes(track) ? TRACK_ORDER.indexOf(track) : TRACK_ORDER.length);
/* One reading path: each track's path, then the next track's, and round again. */
let order;
const readingOrder = () => (order ||= Object.keys(loadPaths()).sort((a, b) => rank(a) - rank(b)).flatMap(trackOrder));
const notLive = manifest.cases.filter((c) => c.status !== 'live' && c.status !== 'merged');

/**
 * Real "next wave" teaser data (design-backlog idea #3). manifest.json's
 * `wave` field isn't a clean partition of `status` — one case is
 * status:"live" but wave:3, and one is status:"idea" but wave:1 — so this
 * counts not-yet-live cases per wave, then picks the lowest wave number
 * above 1 as "next" (wave 1 is the live wave overall; a lone straggler
 * idea-case inside it shouldn't make wave 1 read as "still upcoming").
 */
const notLiveWaveCounts = {};
notLive.forEach((c) => {
  notLiveWaveCounts[c.wave] = (notLiveWaveCounts[c.wave] || 0) + 1;
});
const candidateWaves = Object.keys(notLiveWaveCounts)
  .map(Number)
  .filter((w) => w > 1);
const nextWaveNumber = candidateWaves.length ? Math.min(...candidateWaves) : null;
const nextWave = nextWaveNumber
  ? { number: nextWaveNumber, count: notLiveWaveCounts[nextWaveNumber] }
  : null;

function titleCaseTrack(track) {
  return String(track || '')
    .replace(/-/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function caseNav(slug) {
  if (!slug) return null;
  const idx = liveCases.findIndex((c) => c.slug === slug);
  if (idx === -1) return null;

  const current = liveCases[idx];
  const inTrack = trackOrder(current.track);
  const trackIdx = inTrack.findIndex((c) => c.slug === slug);

  const all = readingOrder();
  const at = all.findIndex((c) => c.slug === slug);
  const next = all.length > 1 ? all[(at + 1) % all.length] : null;
  const prev = all.length > 1 ? all[(at - 1 + all.length) % all.length] : null;

  function pack(c) {
    if (!c) return null;
    return {
      slug: c.slug,
      title: c.title,
      track: c.track,
      href: `/${c.slug}/`,
    };
  }

  return {
    current: pack(current),
    next: pack(next),
    prev: pack(prev),
    trackIndex: trackIdx + 1,
    trackTotal: inTrack.length,
    trackEnd: trackIdx === inTrack.length - 1,
    liveIndex: idx + 1,
    liveTotal: liveCases.length,
    trackLabel: titleCaseTrack(current.track),
  };
}

/* The live cases a case page writes for casey-companion.js, which picks "Casey
 * recommends" from them: its related slugs first, then the first unread case in
 * the page's track. So only those cases, only the three fields it reads, and in
 * liveCases order, because the pick takes the first match. */
function companionIndex(track, relatedSlugs) {
  const related = new Set(relatedSlugs || []);
  return liveCases
    .filter((c) => c.track === track || related.has(c.slug))
    .map((c) => ({ slug: c.slug, title: c.title, track: c.track }));
}

const turns = {};
const turnOf = new Map(liveCases.map((c) => [c, (turns[c.track] = (turns[c.track] || 0) + 1)]));
const hubGridCases = [
  ...[...liveCases].sort((a, b) => turnOf.get(a) - turnOf.get(b)),
  ...notLive,
];

module.exports = {
  liveCases,
  hubGridCases,
  TRACK_ORDER,
  liveCaseCount: liveCases.length,
  caseNav,
  companionIndex,
  nextWave,
};
