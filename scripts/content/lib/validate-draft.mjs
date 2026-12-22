// Validators for drafted case prose and checks. Limits sit just above the largest value on any live case (22 Dec).
import { KNOWN_BOILERPLATE_HINTS } from '../../social/lib/content.mjs';
import { KNOWN_VOICE_BOILERPLATE_MARKERS } from './voice-boilerplate.mjs';

export const CHAPTERS = ['hook', 'concept', 'story-1', 'fe-depth', 'takeaway'];
const TONES = ['junior', 'mid', 'staff'];
const WORD_BUDGET = { hook: 170, concept: 170, 'story-1': 190, 'fe-depth': 250, takeaway: 50 };
const MAX_JUNIOR_GRADE = 22;
const MAX_TONE_OVERLAP = 0.5;
const BOILERPLATE = [...KNOWN_BOILERPLATE_HINTS, ...KNOWN_VOICE_BOILERPLATE_MARKERS];

const words = (s) => (s.match(/\S+/g) || []).length;
const syllables = (w) => Math.max(1, (w.toLowerCase().replace(/[^a-z]/g, '').replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '').match(/[aeiouy]{1,2}/g) || []).length);
// Flesch-Kincaid grade level.
export function grade(text) {
  const ws = text.match(/[A-Za-z']+/g) || [];
  const sentences = Math.max(1, (text.match(/[.!?](\s|$)/g) || []).length);
  return 0.39 * ws.length / sentences + 11.8 * ws.reduce((n, w) => n + syllables(w), 0) / Math.max(1, ws.length) - 15.59;
}
const wordSet = (s) => new Set(s.toLowerCase().match(/[a-z']+/g) || []);
const overlap = (a, b) => { const A = wordSet(a), B = wordSet(b); const both = [...A].filter((w) => B.has(w)).length; return both / Math.max(1, A.size + B.size - both); };

function voice(where, html) {
  const out = [];
  const text = html.replace(/<code>[\s\S]*?<\/code>/g, ' ');
  if (/—|&mdash;|(–|&ndash;)(?!\s?\d)/.test(text)) out.push(`${where}: em dash, or en dash outside a range`);
  if (/\bTODO[(:]/.test(text)) out.push(`${where}: TODO left in`);
  if (/`|\*\*|^#|\[[^\]]+\]\(/m.test(text)) out.push(`${where}: Markdown syntax`);
  if (/<(?!\/?(code|strong)>)[a-z/]/i.test(text)) out.push(`${where}: HTML other than <code> and <strong>`);
  const stock = BOILERPLATE.find((b) => text.includes(b));
  if (stock) out.push(`${where}: boilerplate "${stock.slice(0, 40)}"`);
  return out;
}

/** Problems with a draft in the drafting schema's shape; [] means it passes. */
export function validateDraft(draft) {
  const problems = [];
  const chapters = draft?.chapters ?? [];
  for (const id of CHAPTERS) if (chapters.filter((c) => c.chapter === id).length !== 1) problems.push(`${id}: expected exactly once`);
  const juniorGrades = [];
  for (const ch of chapters) {
    const id = ch.chapter;
    if (!ch.headline?.trim() || ch.headline.length > 100) problems.push(`${id}: headline missing or over 100 characters`);
    problems.push(...voice(`${id} headline`, ch.headline || ''));
    for (const t of TONES) {
      const ps = (ch.tones?.[t] ?? []).filter((p) => p.trim());
      const where = `${id}/${t}`;
      if (!ps.length) { problems.push(`${where}: empty`); continue; }
      if (ps.length > (id === 'takeaway' ? 1 : 4)) problems.push(`${where}: ${ps.length} paragraphs`);
      const text = ps.join(' ');
      if (words(text) > WORD_BUDGET[id]) problems.push(`${where}: ${words(text)} words, budget ${WORD_BUDGET[id]}`);
      problems.push(...voice(where, text));
      if (t === 'junior' && id !== 'takeaway') juniorGrades.push(grade(text));
      if (id === 'story-1' && /\b(true story|really happened|based on (a )?real)\b/i.test(text)) problems.push(`${where}: claims the story is real`);
    }
    const [j, m, s] = TONES.map((t) => (ch.tones?.[t] ?? []).join(' '));
    if (j && m && s && Math.max(overlap(j, m), overlap(m, s), overlap(j, s)) > MAX_TONE_OVERLAP) problems.push(`${id}: tones read as one text resized`);
  }
  const mean = juniorGrades.reduce((a, b) => a + b, 0) / Math.max(1, juniorGrades.length);
  if (mean > MAX_JUNIOR_GRADE) problems.push(`junior reading grade ${mean.toFixed(1)}, limit ${MAX_JUNIOR_GRADE}`);
  return problems;
}

/**
 * Problems with one check ({ question, options, correct, why }); [] means it passes.
 * These are structural proxies: whether each wrong option is a misconception readers hold is a human review.
 */
export function validateCheck(c, where = 'check') {
  const problems = [];
  if (!c.question?.trim()) problems.push(`${where}: no question`);
  if (!c.why?.trim()) problems.push(`${where}: no explanation`);
  const opts = c.options ?? [];
  if (opts.length < 3 || opts.length > 4) problems.push(`${where}: ${opts.length} options, needs 3 or 4`);
  if (!Number.isInteger(c.correct) || c.correct < 0 || c.correct >= opts.length) problems.push(`${where}: no correct option`);
  if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) problems.push(`${where}: repeated option`);
  if (opts.some((o) => /\b(all|none) of the above\b/i.test(o))) problems.push(`${where}: "all/none of the above" tells the reader nothing`);
  const wrong = opts.filter((_, i) => i !== c.correct);
  if (opts[c.correct] && wrong.length && opts[c.correct].length > 2 * Math.max(...wrong.map((o) => o.length))) problems.push(`${where}: the right answer is the long one`);
  for (const t of [c.question, c.why, ...opts]) if (/—|–(?!\s?\d)|\bTODO[(:]/.test(t || '')) problems.push(`${where}: dash or TODO in "${t.slice(0, 30)}"`);
  return problems;
}
