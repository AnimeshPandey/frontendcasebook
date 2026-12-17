const NAME = /^[a-z0-9-]{1,80}$/;
const LISTS = ['casesStarted', 'casesCompleted', 'milestones', 'confettiSeenSlugs'];
const MAX = 1000;

const names = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === 'string' && NAME.test(n)) : []);
const lastRead = (entry) => entry?.at ?? 0;

function clean(raw) {
  const entry = {};
  if (names([raw?.chapter]).length) entry.chapter = raw.chapter;
  if (Number.isFinite(raw?.pct)) entry.pct = Math.max(0, Math.min(1, raw.pct));
  if (Number.isFinite(raw?.at)) entry.at = raw.at;
  if (typeof raw?.completedAt === 'string' && Date.parse(raw.completedAt)) entry.completedAt = new Date(raw.completedAt).toISOString();
  return entry;
}

/**
 * Joins two copies of a reader's progress and drops anything that isn't progress.
 * Nothing read is ever lost; for a case in both, the later reading position and the later completion win.
 * Tone, Casey's volume and other settings are left out: they belong to the device.
 */
export function mergeProgress(mine, theirs) {
  const out = {};
  for (const key of LISTS) {
    out[key] = [...new Set([...names(mine?.[key]), ...names(theirs?.[key])])].slice(0, MAX);
  }

  const cases = new Map();
  for (const side of [mine, theirs]) {
    for (const [slug, raw] of Object.entries(side?.caseProgress ?? {})) {
      if (!NAME.test(slug)) continue;
      const a = cases.get(slug);
      const b = clean(raw);
      const entry = { ...(a && lastRead(a) >= lastRead(b) ? a : b) };
      const completed = [a?.completedAt, b.completedAt].filter(Boolean).sort().at(-1);
      if (completed) entry.completedAt = completed;
      if (a || cases.size < MAX) cases.set(slug, entry);
    }
  }
  out.caseProgress = Object.fromEntries(cases);

  out.lastSlug = names([mine?.lastSlug, theirs?.lastSlug])
    .sort((a, b) => lastRead(cases.get(b)) - lastRead(cases.get(a)))[0] ?? null;
  return out;
}
