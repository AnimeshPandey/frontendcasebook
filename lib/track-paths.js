const manifest = require('../src/_data/manifest.json');
const chapters = require('../src/_data/fdm/chapters.json');
const concepts = require('../src/_data/fdm/concepts.json');
const { chaptersForCase } = require('./fdm-links');
const caseSource = require('./case-source');

const level = (ch) => (ch ? Number(String(ch.level).slice(1)) || 9 : 99);
const key = (e) => [level(e.chapter), e.case.tier === 'pro' ? 1 : 0, String(e.case.publishedAt || ''), e.case.slug];
const cmp = (a, b) => {
  const x = key(a), y = key(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
};

// ponytail: O(n³) over one track (≤ 40 cases); a heap if a track ever holds hundreds
function orderPath(cases, chapterFor, book = chapters) {
  const byNum = new Map(book.map((c) => [c.num, c]));
  const memo = new Map();
  const ancestors = (num) => {
    if (!memo.has(num)) {
      const set = new Set();
      memo.set(num, set);
      for (const b of (byNum.get(num) || {}).buildsOn || []) [b, ...ancestors(b)].forEach((n) => set.add(n));
    }
    return memo.get(num);
  };
  const needs = (a, b) => a.chapter && b.chapter && a.chapter.num !== b.chapter.num && ancestors(a.chapter.num).has(b.chapter.num);
  const left = cases.map((c) => ({ case: c, chapter: chapterFor(c) || null }));
  const out = [];
  while (left.length) {
    const next = left.filter((e) => !left.some((o) => needs(e, o))).sort(cmp)[0];
    out.push(next);
    left.splice(left.indexOf(next), 1);
  }
  return out;
}

let cached;
function trackPaths() {
  if (cached) return cached;
  const byTrack = {};
  for (const c of manifest.cases) if (c.status === 'live') (byTrack[c.track] ||= []).push(c);
  cached = {};
  for (const [track, list] of Object.entries(byTrack).sort(([a], [b]) => a.localeCompare(b))) {
    cached[track] = orderPath(list, (c) => chaptersForCase(c, concepts, chapters)[0]);
  }
  return cached;
}

const TONES = ['junior', 'mid', 'staff'];
function takeaways(slug) {
  const box = (caseSource.caseHtml(slug) || '').match(/<div class="case-takeaway">([\s\S]*?)<\/div>\s*<\/section>/);
  if (!box) return [];
  return [...box[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map(([, li]) => Object.fromEntries(TONES.map((t) => {
    const m = li.match(new RegExp(`<div class="tone-${t}">([\\s\\S]*?)</div>`));
    return [t, m ? m[1].trim() : ''];
  })));
}

function agentPath() {
  const live = new Map(manifest.cases.filter((c) => c.status === 'live').map((c) => [c.slug, c]));
  const challenges = require('../src/_data/challengeList.js');
  let n = 0;
  return require('../src/_data/agent-path.json').stages.map((s) => ({
    name: s.name,
    line: s.line,
    challenge: s.challenge ? challenges.find((c) => c.slug === s.challenge) : null,
    cases: s.cases.filter((c) => live.has(c.slug)).map((c) => ({
      n: ++n, slug: c.slug, line: c.line, title: live.get(c.slug).title, track: live.get(c.slug).track,
      also: live.has(c.also) ? { slug: c.also, title: live.get(c.also).title } : null,
    })),
  })).filter((s) => s.cases.length);
}

module.exports = { orderPath, trackPaths, takeaways, agentPath };
