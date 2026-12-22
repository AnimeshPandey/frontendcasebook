// Pure quiz logic shared by the page and the build: ids, seeded selection, scoring.

export function questionId(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

export function rng(seed) {
  let a = parseInt(questionId(String(seed)), 36);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, seed) {
  const out = list.slice();
  const r = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const LENGTHS = [5, 10, 20];
export const MODES = ['learn', 'test', 'timed'];
export const LEVELS = ['junior', 'mid', 'staff'];
export const SECONDS_PER_QUESTION = 60;

export function newSeed(random = Math.random) {
  return Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0');
}

export function readParams(search) {
  const p = new URLSearchParams(search);
  const list = (k) => (p.get(k) || '').split(/[.,]/).map((s) => s.trim()).filter(Boolean);
  const n = Number(p.get('n'));
  return {
    tracks: list('t').filter((s) => /^[a-z0-9-]{1,60}$/.test(s)),
    parts: list('p').map(Number).filter((x) => Number.isInteger(x) && x > 0 && x < 1000),
    level: LEVELS.includes(p.get('l')) ? p.get('l') : '',
    n: LENGTHS.includes(n) ? n : 10,
    mode: MODES.includes(p.get('m')) ? p.get('m') : 'learn',
    seed: /^[a-z0-9]{1,12}$/.test(p.get('s') || '') ? p.get('s') : '',
    ids: list('q').filter((s) => /^[a-z0-9]{1,8}$/.test(s)).slice(0, 20),
  };
}

export function writeParams(f) {
  const p = new URLSearchParams();
  if (f.tracks?.length) p.set('t', [...f.tracks].sort().join(','));
  if (f.parts?.length) p.set('p', [...f.parts].sort((a, b) => a - b).join(','));
  if (f.level) p.set('l', f.level);
  p.set('n', String(f.n));
  p.set('m', f.mode);
  if (f.seed) p.set('s', f.seed);
  if (f.ids?.length) p.set('q', f.ids.join('.'));
  return p.toString().replace(/%2C/g, ',');
}

export function topicOf(q) {
  return q.source === 'case' ? `track:${q.track}` : `part:${q.part}`;
}

export function pool(bank, f) {
  const tracks = new Set(f.tracks || []);
  const parts = new Set(f.parts || []);
  const any = !tracks.size && !parts.size;
  return bank.questions.filter((q) => {
    if (f.level && q.level !== f.level) return false;
    if (any) return true;
    if (q.source === 'case') return tracks.has(q.track);
    return parts.has(q.part) || q.cases.some((s) => tracks.has(bank.cases[s]?.track));
  });
}

// Unseen questions first, each group in the seed's order, so a reader's runs don't repeat early.
export function select(bank, f, seen = {}) {
  const byId = new Map(bank.questions.map((q) => [q.id, q]));
  if (f.ids?.length) {
    const fixed = f.ids.map((id) => byId.get(id)).filter(Boolean);
    if (fixed.length === f.ids.length) return fixed;
  }
  const order = shuffle(pool(bank, f), f.seed || 'casebook');
  return [...order.filter((q) => !seen[q.id]), ...order.filter((q) => seen[q.id])].slice(0, f.n);
}

export function arrange(q, seed) {
  const order = shuffle(q.options.map((_, i) => i), `${seed}:${q.id}`);
  return { options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer), order };
}

export function score(questions, picks, topicLabel = (t) => t) {
  const topics = new Map();
  let right = 0;
  const missed = [];
  questions.forEach((q, i) => {
    const ok = picks[i] === q.answer;
    if (ok) right++;
    else missed.push({ q, picked: picks[i] ?? null });
    const key = topicOf(q);
    const t = topics.get(key) || { key, label: topicLabel(key), right: 0, total: 0, missed: [] };
    t.total++;
    if (ok) t.right++;
    else t.missed.push(q);
    topics.set(key, t);
  });
  const all = [...topics.values()];
  const weak = all.filter((t) => t.missed.length && t.right / t.total < 0.7)
    .sort((a, b) => b.missed.length - a.missed.length || a.right / a.total - b.right / b.total || a.label.localeCompare(b.label))
    .slice(0, 5);
  return { right, total: questions.length, topics: all, weak, missed };
}

export function reviewSlugs(missed) {
  return [...new Set(missed.flatMap(({ q }) => (q.source === 'case' ? [q.slug] : q.cases.slice(0, 2))))];
}
