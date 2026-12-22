const { readFileSync } = require('node:fs');
const path = require('node:path');
const { cases } = require('./manifest.json');
const { expand } = require('../../lib/components');

const CLOSE = 0.14;

const words = (slug) => {
  const src = expand(readFileSync(path.join(__dirname, '../cases', slug, 'index.njk'), 'utf8'), slug);
  const text = src.replace(/^---[\s\S]*?\n---/, '').replace(/\{[#%{][\s\S]*?[#%}]\}|<[^>]+>|&#?\w+;/g, ' ').toLowerCase();
  const counts = new Map();
  for (const w of text.match(/[a-z][a-z0-9-]{3,}/g) || []) counts.set(w, (counts.get(w) || 0) + 1);
  return counts;
};

/** For each live case, the slugs of the live cases whose words overlap most (TF-IDF cosine), closest first. */
module.exports = () => {
  const docs = cases.filter((c) => c.status === 'live').map((c) => ({ slug: c.slug, counts: words(c.slug) }));
  const seenIn = new Map();
  for (const { counts } of docs) for (const w of counts.keys()) seenIn.set(w, (seenIn.get(w) || 0) + 1);
  for (const d of docs) {
    d.v = new Map();
    let sum = 0;
    for (const [w, n] of d.counts) {
      const x = (1 + Math.log(n)) * Math.log(docs.length / seenIn.get(w));
      d.v.set(w, x);
      sum += x * x;
    }
    for (const [w, x] of d.v) d.v.set(w, x / Math.sqrt(sum));
  }
  const score = (a, b) => { let s = 0; for (const [w, x] of a.v) s += x * (b.v.get(w) || 0); return s; };
  return Object.fromEntries(docs.map((d) => [d.slug, docs.filter((o) => o !== d)
    .map((o) => [score(d, o), o.slug]).filter(([s]) => s > CLOSE).sort((a, b) => b[0] - a[0] || a[1].localeCompare(b[1])).slice(0, 3).map(([, s]) => s)]));
};
