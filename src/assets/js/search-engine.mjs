// The one search engine: words in, ranked documents out. It runs in the browser and in Node tests,
// has no dependencies and sends nothing anywhere.
import { prepare, lookup, norm } from './tools/errors.mjs';

// How much a word found in each field counts.
const FIELDS = { symptoms: 3, title: 2.5, slug: 2, errors: 2, aliases: 3, principle: 1.2, keywords: 1, track: 0.5 };
const TYPE_WEIGHT = { case: 1, guide: 0.9, book: 0.75, library: 0.5 };
const MAX_QUERY = 2000;

const STOP = new Set(
  ('a an and any are as at be been but by can cannot cant could did do does doesnt dont even for from get gets getting ' +
    'got had has have how i if in into is isnt it its just me my no not of off on one only or our out over so some still ' +
    'that the their them then there these they this to too up use very was we what when where which while who why will ' +
    'with wont would you your app site website page thing things work working works').split(' '),
);

export function stem(word) {
  let w = word;
  if (w.length > 4 && w.endsWith('ies')) w = `${w.slice(0, -3)}y`;
  else if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  w = w.replace(/([bdgmnprt])\1$/, '$1');
  if (w.length > 4 && w.endsWith('e')) w = w.slice(0, -1);
  return w;
}

// Drop what differs from one machine to the next: addresses, paths, line numbers and build hashes.
export function shape(text) {
  return String(text || '')
    .slice(0, MAX_QUERY)
    .replace(/\b(?:https?|wss?|file|webpack|chrome-extension):\/\/\S+/g, ' ')
    .replace(/(?:^|[\s(])(?:\.{0,2}\/)?[\w@.-]+(?:\/[\w@.-]+)+(?::\d+)*/g, ' ')
    .replace(/:\d+(?::\d+)?\b/g, ' ')
    .replace(/\b(?=[a-f0-9]*\d)(?=[a-f0-9]*[a-f])[a-f0-9]{8,}\b/gi, ' ');
}

export function words(text) {
  const out = [];
  const add = (w) => {
    const lower = w.toLowerCase();
    if (lower.length > 1 && !STOP.has(lower)) out.push(stem(lower));
  };
  // Decimals such as 0.1 stay whole: split at the dot they are too short to keep.
  for (const decimal of String(text || '').match(/\d+(?:\.\d+)+/g) || []) add(decimal);
  for (const chunk of String(text || '').split(/[^\p{L}\p{N}_-]+/u)) {
    if (!chunk) continue;
    const parts = chunk.split(/[-_]+/).filter(Boolean);
    // z-index is also zindex.
    if (parts.length > 1) add(parts.join(''));
    for (const part of parts) {
      add(part);
      // ChunkLoadError and useEffect are also their words.
      const camel = part.split(/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/);
      if (camel.length > 1) camel.forEach(add);
    }
  }
  return out;
}

// One swap, insertion, deletion or neighbouring transposition.
export function oneEditApart(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x, y) => a.slice(x) === b.slice(y);
  if (a.length === b.length) return rest(i + 1, i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(i + 2, i + 2));
  return a.length > b.length ? rest(i + 1, i) : rest(i, i + 1);
}

const fieldText = (doc, field) => {
  const value = field === 'slug' ? String(doc.slug || '').replace(/-/g, ' ') : doc[field];
  return Array.isArray(value) ? value.join(' · ') : String(value || '');
};

// A pasted file or trace has a tool that reads it whole, which beats searching for its words.
const PASTES = [
  [/"lighthouseVersion"/, '/tools/lighthouse/', 'a Lighthouse report'],
  [/"traceEvents"/, '/tools/trace/', 'a performance trace'],
  [/"violations"\s*:[\s\S]*"(passes|inapplicable)"/, '/tools/axe/', 'axe results'],
  [/"log"\s*:[\s\S]*"entries"/, '/tools/har/', 'a HAR file'],
  [/"modules"\s*:[\s\S]*"chunks"|"chunks"\s*:[\s\S]*"modules"/, '/tools/bundle/', 'bundle stats'],
  [/(^|\n)\s*(at\s.+|\S*@\S+):\d+:\d+\)?[\s\S]*\n\s*(at\s.+|\S*@\S+):\d+:\d+/, '/tools/stack/', 'a stack trace'],
  [/(^|\n)(content-type|cache-control|content-security-policy|set-cookie|strict-transport-security|access-control-[a-z-]+):[^\n]*\n[\s\S]*?(^|\n)?[a-z-]+:/i, '/tools/headers/', 'response headers'],
  [/^\s*<(!doctype|html|body|div|span|button|a|img|form|input|label|nav|main|section|ul|table)\b[\s\S]*>/i, '/tools/names/', 'HTML'],
];

export function detectPaste(text) {
  const head = String(text || '').slice(0, 200000);
  const found = PASTES.find(([pattern]) => pattern.test(head));
  return found ? { url: found[1], label: found[2] } : null;
}

export function createEngine(index, synonyms = index.synonyms || []) {
  const docs = [].concat(index.cases || [], index.guides || [], index.book || [], index.library || []);
  const terms = docs.map(() => new Map()); // term -> weighted count
  const lengths = docs.map(() => 0);
  const known = new Set(); // every term anywhere, for completing and correcting a word
  docs.forEach((doc, i) => {
    for (const [field, weight] of Object.entries(FIELDS)) {
      for (const term of words(fieldText(doc, field))) {
        terms[i].set(term, (terms[i].get(term) || 0) + weight);
        lengths[i] += weight;
      }
    }
    for (const term of terms[i].keys()) known.add(term);
  });
  // Cases are weighed against each other only, so a new guide or chapter cannot push a case down.
  const pools = [docs.map((d) => d.type === 'case'), docs.map((d) => d.type !== 'case')].map((inPool) => {
    const count = new Map(); // term -> number of documents in the pool
    let size = 0;
    let total = 0;
    inPool.forEach((yes, i) => {
      if (!yes) return;
      size++;
      total += lengths[i];
      for (const term of terms[i].keys()) count.set(term, (count.get(term) || 0) + 1);
    });
    return { count, size, average: total / Math.max(1, size) };
  });
  const vocabulary = [...known];
  const groups = synonyms.map((group) => group.map((phrase) => ({ phrase: ` ${norm(phrase)} `, terms: words(phrase) })));
  const messages = index.errors ? prepare(index.errors) : null;

  // Each word of the query becomes a concept: the word, and weaker stand-ins for it.
  function concepts(query) {
    const list = [...new Set(words(shape(query)))].slice(0, 24);
    const padded = ` ${norm(query).replace(/[^\p{L}\p{N} ]+/gu, ' ')} `;
    const typing = !/\s$/.test(query);
    return list.map((term, n) => {
      const alts = new Map([[term, 1]]);
      const offer = (t, weight) => { if (known.has(t) && (alts.get(t) || 0) < weight) alts.set(t, weight); };
      for (const group of groups) {
        if (!group.some((g) => g.terms.includes(term) && padded.includes(g.phrase.trim()))) continue;
        for (const g of group) if (g.terms.length === 1) offer(g.terms[0], 0.7);
      }
      const real = known.has(term);
      if (term.length >= 3 && (!real || (typing && n === list.length - 1))) {
        for (const t of vocabulary) if (t.startsWith(term)) offer(t, real ? 0.5 : 0.7);
      }
      if (!real && term.length >= 4) for (const t of vocabulary) if (oneEditApart(term, t)) offer(t, 0.6);
      return { term, alts };
    });
  }

  const idf = (t, pool) => Math.log(1 + (pool.size - pool.count.get(t) + 0.5) / (pool.count.get(t) + 0.5));

  function find(query, { limit = 20 } = {}) {
    const q = String(query || '').slice(0, MAX_QUERY).trim();
    const empty = { query: q, results: [], strong: false, terms: [] };
    if (!q) return empty;
    const list = concepts(String(query).slice(0, MAX_QUERY));
    // A message a browser prints points straight at its case.
    const exact = new Map();
    if (messages) for (const r of lookup(q, messages).results) exact.set(r.slug, r.tier === 'partial' ? 8 : 30);
    const phrase = norm(q);
    const scored = [];
    docs.forEach((doc, i) => {
      let score = 0;
      let covered = 0;
      const hits = [];
      const pool = pools[doc.type === 'case' ? 0 : 1];
      for (const { alts } of list) {
        let best = 0;
        let bestTerm = null;
        for (const [term, weight] of alts) {
          const tf = terms[i].get(term);
          if (!tf) continue;
          const value = (weight * idf(term, pool) * (tf * 2.2)) / (tf + 1.2 * (0.4 + 0.6 * (lengths[i] / pool.average)));
          if (value > best) { best = value; bestTerm = term; }
        }
        if (best) { covered++; score += best; hits.push(bestTerm); }
      }
      const coverage = list.length ? covered / list.length : 0;
      score *= 0.25 + 0.75 * coverage * coverage;
      let symptom = null;
      let symptomHits = 0;
      for (const line of doc.symptoms || []) {
        const found = new Set(words(line));
        const n = hits.filter((t) => found.has(t)).length;
        if (n > symptomHits) { symptom = line; symptomHits = n; }
        const said = norm(line);
        // Either the reader typed part of the line, or pasted a longer text that holds all of it.
        if ((phrase.length >= 8 && said.includes(phrase)) || (said.length >= 16 && phrase.includes(said))) { score += 8; symptom = line; symptomHits = hits.length; }
      }
      // Words that meet in one line are worth more than words spread over the page.
      if (symptomHits > 1) score *= 1 + (0.5 * symptomHits) / list.length;
      if (norm(doc.title || '') === phrase) score += 20;
      const bonus = doc.type === 'case' ? exact.get(doc.slug) || 0 : 0;
      score += bonus;
      if (!score) return;
      score *= TYPE_WEIGHT[doc.type] ?? 1;
      if (doc.type === 'case') score *= doc.status === 'live' ? 1.05 : 0.6;
      scored.push({ doc, score, coverage, hits, symptom, exact: bonus > 0 });
    });
    scored.sort((a, b) => b.score - a.score || String(a.doc.slug).localeCompare(String(b.doc.slug)));
    const top = scored[0];
    const need = list.length <= 2 ? 1 : 0.6;
    const strong = Boolean(top && (top.exact || (top.coverage >= need && top.score >= 2)));
    // Cut the long tail: each kind of page is judged against the best of its own kind.
    const best = new Map();
    for (const r of scored) if (!best.has(r.doc.type)) best.set(r.doc.type, r.score);
    // The first three cases always stay, so what other pages score cannot remove one.
    const firstCases = new Set(scored.filter((r) => r.doc.type === 'case').slice(0, 3));
    const kept = scored.filter((r, i) => i < 3 || firstCases.has(r) || r.score >= best.get(r.doc.type) * 0.35);
    return { query: q, results: kept.slice(0, limit), strong, terms: list.map((c) => c.term) };
  }

  return { find };
}
