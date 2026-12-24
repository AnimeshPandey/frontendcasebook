export const DAYS = 14;
export const KEY = 'casebook-plan-v1';
export const LEVELS = ['junior', 'mid', 'staff'];
const REVIEW_DAY = 7, MAX_A_DAY = 3;

export function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

const quiz = (ids, level, n, mode) => `/quiz/?t=${ids.join('.')}&l=${level}&n=${n}&m=${mode}`;

export function buildPlan({ tracks, start, level }) {
  const queues = tracks.map((t) => t.cases.map((c) => ({ ...c, track: t.id })));
  const readDays = DAYS - 2;
  const picked = [];
  for (let i = 0; picked.length < readDays * MAX_A_DAY && queues.some((q) => q.length); i++) {
    const q = queues[i % queues.length];
    if (q.length) picked.push(q.shift());
  }
  const per = Math.max(1, Math.ceil(picked.length / readDays));
  const all = tracks.map((t) => t.id);
  const days = [];
  for (let n = 1, k = 0; n <= DAYS; n++) {
    const tasks = [];
    if (n === REVIEW_DAY) {
      tasks.push({ kind: 'review', label: 'Review the cases you have read so far', href: '/review/' });
      tasks.push({ kind: 'quiz', label: 'Quiz on all your topics, scored', href: quiz(all, level, 20, 'test') });
    } else if (n === DAYS) {
      for (const t of tracks) tasks.push({ kind: 'sheet', label: `Read the ${t.label} cheat sheet`, href: `/tracks/${t.id}/cheatsheet/` });
      tasks.push({ kind: 'quiz', label: 'A timed quiz on all your topics', href: quiz(all, level, 10, 'timed') });
    } else {
      const today = picked.slice(k, (k += per));
      for (const c of today) tasks.push({ kind: 'case', slug: c.slug, label: c.title, href: `/${c.slug}/` });
      const ids = [...new Set(today.map((c) => c.track))];
      tasks.push({ kind: 'quiz', label: ids.length ? 'Quiz on today\'s cases' : 'Quiz on all your topics', href: quiz(ids.length ? ids : all, level, 5, 'learn') });
      if (n % 2 === 0 || !today.length) tasks.push({ kind: 'drill', label: 'One interview drill question', href: '/book/drill/' });
    }
    days.push({ n, date: addDays(start, n - 1), tasks: tasks.map((t, i) => ({ id: `${n}-${i}`, ...t })) });
  }
  return { days, skipped: queues.reduce((s, q) => s + q.length, 0), cases: picked.length };
}

export function readSaved(raw) {
  try {
    const p = JSON.parse(raw);
    const ok = p && p.v === 1 && /^\d{4}-\d{2}-\d{2}$/.test(p.start) && Array.isArray(p.tracks) && p.tracks.every((t) => /^[a-z0-9-]{1,60}$/.test(t))
      && LEVELS.includes(p.level) && Array.isArray(p.done) && p.done.every((d) => /^\d{1,2}-\d{1,2}$/.test(d));
    return ok ? p : null;
  } catch (e) {
    return null;
  }
}
