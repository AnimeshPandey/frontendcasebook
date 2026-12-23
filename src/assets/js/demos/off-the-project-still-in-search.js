import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Model ported from book chapter 143, authorization-in-sync-engines.ts (v3.1.0).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

const exp = (rng, mean) => -Math.log(1 - rng.next()) * mean;
export const DAYS = 365;

export function onlineDays(rng, days, spellChance, spellMean) {
  const on = [];
  while (on.length < days) {
    if (rng.next() < spellChance) {
      const n = Math.max(1, Math.round(exp(rng, spellMean)));
      for (let i = 0; i < n && on.length < days; i++) on.push(false);
    } else on.push(true);
  }
  return on;
}

export function workspace(rng, users, projects, total) {
  const pick = (n) => Math.floor(rng.next() * n);
  const rows = Array.from({ length: projects }, () => Math.round((total / projects) * (0.5 + rng.next())));
  const make = () => {
    const members = [];
    const open = new Map();
    const ever = new Set();
    const join = (project, from) => {
      const m = { project, from, to: DAYS };
      members.push(m);
      open.set(project, m);
      ever.add(project);
    };
    while (open.size < 3) {
      const p = pick(projects);
      if (!ever.has(p)) join(p, 0);
    }
    for (let day = exp(rng, 180); day < DAYS; day += exp(rng, 180)) {
      const d = Math.floor(day);
      const leaving = [...open.keys()][pick(open.size)];
      open.get(leaving).to = d;
      open.delete(leaving);
      let next = pick(projects);
      while (ever.has(next)) next = pick(projects);
      join(next, d);
    }
    const resets = [];
    for (let day = exp(rng, 180); day < DAYS; day += exp(rng, 180)) resets.push(Math.floor(day));
    return { online: onlineDays(rng, DAYS, 0.01, 5), resets, members };
  };
  return { rows, users: Array.from({ length: users }, make) };
}

export const SYNC = [
  { how: 'sync the whole workspace, hide rows in the UI', id: 'all' },
  { how: 'filter on the server when a client subscribes, keep what was synced', id: 'subscribe' },
  { how: 'filter on the server and send removals, but the search index keeps entries', id: 'index' },
  { how: 'send removals that also purge the search index and file cache', id: 'purge' },
];

const firstFrom = (from, ok) => {
  for (let d = from; d < DAYS; d++) if (ok(d)) return d;
  return DAYS;
};

// The search index rebuilds on the first day of each week, skipped if offline.
export function removedAt(u, leave, s) {
  if (s.id === 'all') return DAYS;
  if (s.id === 'subscribe') return u.resets.find((r) => r >= leave) ?? DAYS;
  if (s.id === 'index') return firstFrom(leave, (d) => u.online[d] && d % 7 === 0);
  return firstFrom(leave, (d) => u.online[d]);
}

export function exposure(ws, s) {
  let unauthorized = 0;
  let authorized = 0;
  let longest = 0;
  const total = ws.rows.reduce((a, b) => a + b, 0);
  for (const u of ws.users) {
    let memberDays = 0;
    for (const m of u.members) {
      const rows = ws.rows[m.project];
      authorized += rows * (m.to - m.from);
      memberDays += rows * (m.to - m.from);
      if (m.to < DAYS) {
        const gone = removedAt(u, m.to, s);
        if (s.id !== 'all') unauthorized += rows * (gone - m.to);
        longest = Math.max(longest, gone - m.to);
      }
    }
    if (s.id === 'all') unauthorized += total * DAYS - memberDays;
  }
  const deviceDays = ws.users.length * DAYS;
  return { notAllowed: Math.round((unauthorized / deviceDays) * 10) / 10, synced: Math.round((authorized + unauthorized) / deviceDays), longest };
}

export function moves(ws, s) {
  return ws.users.flatMap((u) => u.members.filter((m) => m.to < DAYS).map((m) => ({ days: removedAt(u, m.to, s) - m.to, offline: !u.online[m.to] })));
}

export function year(id) {
  const ws = workspace(mulberry32(143), 200, 40, 60_000);
  const stayed = moves(ws, SYNC.find((s) => s.id === id)).filter((m) => m.days >= 1);
  return {
    ...exposure(ws, SYNC.find((s) => s.id === id)),
    moves: moves(ws, SYNC[0]).length,
    stayed: stayed.length,
    offline: stayed.filter((m) => m.offline).length,
    all: exposure(ws, SYNC[0]).notAllowed,
    subscribe: exposure(ws, SYNC[1]).notAllowed,
  };
}

export const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const LEAVE = 10;
export const HARBOR_ROWS = 1200;
export const OFFLINE = [10, 11, 12];
const TOPICS = ['launch plan', 'supplier shortlist', 'budget', 'risks', 'meeting notes'];

export function laptop() {
  const table = new Map();
  const index = new Map();
  const put = (project, n) => {
    for (let i = 1; i <= n; i++) {
      const text = `${project} ${TOPICS[i % TOPICS.length]} ${i}`;
      table.set(`${project}-${i}`, { project, text });
      index.set(`${project}-${i}`, text.toLowerCase());
    }
  };
  put('Harbor', HARBOR_ROWS);
  put('Lantern', 800);
  return { table, index };
}

export function removeProject(l, project, purge) {
  for (const [id, row] of l.table) {
    if (row.project !== project) continue;
    l.table.delete(id);
    if (purge) l.index.delete(id);
  }
}

export function rebuildIndex(l) {
  l.index = new Map([...l.table].map(([id, row]) => [id, row.text.toLowerCase()]));
}

export const search = (l, q) => [...l.index].filter(([, text]) => text.includes(q.toLowerCase())).map(([id]) => id);
const held = (l, project) => [...l.table.values()].filter((r) => r.project === project).length;

// Day 0 is a Monday, so access ends on a Thursday; the removal applies on the next online day.
export function week(id, offline = []) {
  const l = laptop();
  let removal = true;
  const days = [];
  for (let d = LEAVE; d <= LEAVE + 4; d++) {
    const online = !offline.includes(d);
    if (online && removal) {
      removeProject(l, 'Harbor', id === 'purge');
      removal = false;
    }
    if (online && d % 7 === 0) rebuildIndex(l);
    days.push({ day: WEEK[d % 7], online, table: held(l, 'Harbor'), found: search(l, 'harbor').length });
  }
  const count = (f) => days.filter(f).length;
  return { days, exposed: count((x) => x.table || x.found), tableDays: count((x) => x.table), foundDays: count((x) => x.found) };
}

const n = (x) => x.toLocaleString('en-US');

function weekReport(id, offline) {
  const w = week(id, offline ? OFFLINE : []);
  const items = w.days.map((x) => `<li class="dk-p-4-0 dk-border-t">${x.day}${x.online ? '' : ', laptop offline'}: Harbor rows in the table ${n(x.table)}, search for "harbor" finds ${n(x.found)}. ${x.table || x.found ? status('Harbor readable', 'bad') : status('nothing from Harbor', 'ok')}</li>`).join('');
  let verdict;
  if (!w.exposed) verdict = status("Nothing from Harbor was readable on Soraya's laptop after her access ended.", 'ok');
  else if (w.foundDays > w.tableDays) verdict = status(`Harbor's text stayed searchable for ${w.foundDays} days after Soraya's access ended, ${w.tableDays ? `and the table kept its rows for ${w.tableDays} of them` : 'while her table held none of it'}.`, 'bad');
  else verdict = status(`Harbor stayed on the laptop for ${w.exposed} days, until it reconnected on Sunday. A removal can't reach a laptop that is offline.`, 'warn');
  return `<p class="dk-m-0">${verdict}</p><ul class="dk-list-none dk-m-t8 dk-p-0 dk-fw-400 dk-break">${items}</ul>`;
}

function yearReport(id) {
  const y = year(id);
  const line = `${n(y.notAllowed)} rows a day on each laptop that its user may no longer read.`;
  const detail = id === 'purge'
    ? `${y.stayed} of ${n(y.moves)} project moves left rows behind for a day or more, ${y.offline === y.stayed ? `all ${y.stayed}` : y.offline} on laptops that were offline the day access ended. The longest wait for a connection was ${y.longest} days.`
    : `${y.stayed} of ${n(y.moves)} project moves left the old project's text on the laptop for a day or more, the longest for ${y.longest} days.`;
  return `
    <p class="dk-m-0">${status(line, id === 'purge' ? 'ok' : 'bad')}</p>
    <p class="dk-m-t6 dk-fw-400">200 people, 40 projects and 60,000 rows for a year. Each person starts in 3 projects and moves to a new one about twice a year, and laptops go offline for a few days now and then.</p>
    <p class="dk-m-t6 dk-fw-400">${detail} In the same model, syncing the whole workspace and hiding rows in the UI leaves ${n(y.all)} a day, and filtering only when a client subscribes leaves ${n(y.subscribe)}.</p>`;
}

function setup(vp, id) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">Soraya's laptop keeps a local copy of her projects: a table of rows, and a search index built from it. On Thursday she moves from Harbor to Lantern, and the server sends a removal for Harbor's ${n(HARBOR_ROWS)} rows. ${id === 'purge'
      ? 'The app deletes them from the table and deletes their search entries in the same step.'
      : 'The app deletes them from the table, and rebuilds the search index from the table on Mondays.'}</p>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-offline> <span class="dk-flex-1 dk-min-w-0">Her laptop is offline Thursday to Saturday</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">
      ${btn("Play Soraya's week", 'data-run', true)}
      ${btn('Run the year for 200 people', 'data-year')}
    </div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out role="status"></div>`;
  const out = vp.querySelector('[data-out]');
  const offline = vp.querySelector('[data-offline]');
  const play = () => { out.innerHTML = weekReport(id, offline.checked); };
  vp.querySelector('[data-run]').addEventListener('click', play);
  offline.addEventListener('change', play);
  vp.querySelector('[data-year]').addEventListener('click', () => { out.innerHTML = yearReport(id); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'index'),
    renderFixed: (vp) => setup(vp, 'purge'),
  });
}
