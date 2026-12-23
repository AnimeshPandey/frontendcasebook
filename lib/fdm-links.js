const norm = (s) => ` ${String(s).toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()} `;
const GENERIC = new Set('edge path css js read long task http gc keys key ui form row list lock undo redo drag drop size pool dag vary index state cache event events node tree text time data type page link load font test auth role sort step flag tab tabs id api url dom svg map set log tool tools table layout token tokens model agent error retry queue stream scroll focus theme image render context value values client server'.split(' '));
// Book terms that mean something else in the cases (module side effects vs side channels).
const AMBIGUOUS = new Set(['side effects']);

// Weight 2: concept name, multi-word term or acronym such as csp; weight 1: other single words.
function weighted(concept) {
  const out = new Map();
  for (const raw of [concept.concept, ...concept.terms]) {
    const p = norm(raw);
    const t = p.trim();
    const acronym = /\d/.test(t) || !/[aeiou]/.test(t) || concept.concept.includes(t.toUpperCase());
    const w = AMBIGUOUS.has(t) ? 0 : t.includes(' ') || raw === concept.concept ? 2 : GENERIC.has(t) ? 0 : t.length <= 4 ? (acronym ? 2 : 0) : 1;
    if (w && p.trim().length >= 3) out.set(p, Math.max(out.get(p) || 0, w));
  }
  return out;
}

const titlePhrases = (ch) => {
  const parts = String(ch.title || '').split(/\s*(?:\/|&|,|\band\b)\s*/i).map(norm);
  return parts.filter((p) => p.trim().includes(' ') || (parts.length === 1 && p.trim().length >= 6))
    .flatMap((p) => [p, p.replace(/s $/, ' ')]);
};

// ponytail: phrase match on case title, slug and principle; swap for embeddings if links drift
function chaptersForCase(c, concepts, chapters, limit = 3) {
  const hay = norm(`${c.slug.replace(/-/g, ' ')} ${c.title} ${c.principle || ''}`);
  const hits = {};
  for (const k of concepts) {
    for (const [p, w] of weighted(k)) {
      if (!hay.includes(p)) continue;
      const h = (hits[k.chapter] ||= new Map());
      h.set(p, Math.max(h.get(p) || 0, w));
    }
  }
  for (const ch of chapters) {
    for (const p of titlePhrases(ch)) if (hay.includes(p)) (hits[ch.num] ||= new Map()).set(p, 2);
  }
  if (c.fdmChapter) (hits[c.fdmChapter] ||= new Map()).set('#', 99);
  const score = Object.fromEntries(Object.entries(hits).map(([n, h]) => [n, [...h.values()].reduce((a, b) => a + b, 0)]));
  const byNum = Object.fromEntries(chapters.map((ch) => [ch.num, ch]));
  return Object.entries(score)
    .filter(([n, s]) => s >= 2 && byNum[n])
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([n]) => byNum[n]);
}

module.exports = { chaptersForCase };
