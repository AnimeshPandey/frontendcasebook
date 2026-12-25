import { MENTION, plain, checkClaim } from './lib/support-claims.mjs';

export { webFeatures } from './lib/support-claims.mjs';

const MONTHS = Object.fromEntries(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [m, String(i + 1).padStart(2, '0')]));
const VERSION = /\b(Chrome|Firefox|Safari|Edge) ([0-9]{2,3}(?:\.[0-9])?)\b/g;
const BASELINE = /Baseline (newly |widely )?(?:available )?(?:since|in) ([A-Z][a-z]+) ([0-9]{4})/;

const BLOCK = /<\/(p|li|h[1-6]|td|th|dt|dd|div|tr|blockquote|figcaption|pre)>|<br\s*\/?>/gi;

function bounds(p, i, j) {
  const a = p.lastIndexOf('. ', i);
  const e = p.slice(j).search(/\.(\s|$)/);
  return [a === -1 ? 0 : a + 2, e === -1 ? p.length : j + e];
}

export function mentions(raw) {
  const out = [];
  for (const para of raw.replace(BLOCK, '\n\n').split(/\n\s*\n/)) {
    const p = plain(para).trim();
    const sentences = new Map();
    for (const m of p.matchAll(MENTION)) {
      const [a, b] = bounds(p, m.index, m.index + m[0].length);
      const s = sentences.get(a) || sentences.set(a, { a, b, from: m.index, to: 0, at: [] }).get(a);
      s.to = m.index + m[0].length;
      s.at.push(m.index);
    }
    for (let { a, b, from, to, at } of sentences.values()) {
      if (b - a > 160) {
        if (from - a > 50) a = p.indexOf(' ', from - 50) + 1;
        if (b - to > 50) b = p.lastIndexOf(' ', to + 50);
      }
      const quote = p.slice(a, b).trim();
      for (const index of at) out.push({ para: p, index, quote });
    }
  }
  return out;
}

export function stub(file, quote) {
  const support = Object.fromEntries([...quote.matchAll(VERSION)].map((m) => [m[1].toLowerCase(), m[2]]));
  const b = quote.match(BASELINE);
  return {
    file, quote, key: '',
    ...(Object.keys(support).length && { support }),
    ...(b && MONTHS[b[2]] && { baseline: `${b[1] === 'widely ' ? 'high' : 'low'} ${b[3]}-${MONTHS[b[2]]}` }),
  };
}

const covers = (q, m) => {
  for (let i = m.para.indexOf(q.quote); i !== -1; i = m.para.indexOf(q.quote, i + 1)) if (m.index >= i && m.index < i + q.quote.length) return true;
  return false;
};

export function check({ files, claims = [], ignore = [] }, data) {
  const out = [];
  for (const c of claims) {
    const r = { file: c.file, quote: c.quote, key: c.feature || c.key || null };
    if (!files.has(c.file) || !plain(files.get(c.file)).includes(c.quote)) out.push({ ...r, verdict: 'gone', notes: [files.has(c.file) ? 'The quote is no longer in the file.' : 'The file is missing.'] });
    else if (!r.key) out.push({ ...r, verdict: 'no-key', notes: ['Add the web-features `feature` id or the browser-compat-data `key`.'] });
    else out.push({ ...r, ...checkClaim(c, data) });
  }
  for (const [file, raw] of files) {
    const mine = [...claims, ...ignore].filter((q) => q.file === file);
    const seen = new Set();
    for (const m of mentions(raw)) {
      if (mine.some((q) => covers(q, m)) || seen.has(m.quote)) continue;
      seen.add(m.quote);
      out.push({ file, quote: m.quote, key: null, verdict: 'unlisted', notes: [] });
    }
  }
  return out;
}
