import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const KINDS = ['injection', 'session', 'logic', 'supply chain', 'data exposure'];
export const REAL = 40;
const SEED = 1361;

export function mulberry32(seed = 42) {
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

// likelihood per year, impact in $k, cost in engineer-days
export function threats(rng, n) {
  return Array.from({ length: n }, (_, i) => {
    const kind = KINDS[Math.floor(rng.next() * KINDS.length)];
    return {
      id: `T${String(i + 1).padStart(2, '0')}`,
      kind,
      boundary: rng.next() < 0.6,
      likelihood: Math.round(Math.min(0.9, 0.02 - Math.log(1 - rng.next()) * 0.15) * 100) / 100,
      impact: Math.round(Math.min(5000, 10 / Math.pow(1 - rng.next(), 0.9))),
      cost: Math.max(1, Math.ceil(-Math.log(1 - rng.next()) * 6)),
      listed: rng.next(),
    };
  });
}

export const loss = (t) => t.likelihood * t.impact;

export const FINDERS = [
  { how: 'an OWASP Top 10 checklist', p: { injection: 0.8, session: 0.6, logic: 0.1, 'supply chain': 0.4, 'data exposure': 0.4 }, boundary: 0, abuse: false },
  { how: 'a data-flow diagram, asking what can go wrong at each trust boundary', p: { injection: 0.5, session: 0.5, logic: 0.3, 'supply chain': 0.5, 'data exposure': 0.5 }, boundary: 0.85, abuse: false },
  { how: 'plus abuse cases written with product', p: { injection: 0.5, session: 0.5, logic: 0.3, 'supply chain': 0.5, 'data exposure': 0.5 }, boundary: 0.85, abuse: true },
];

// Business logic flaws do not show on a data-flow diagram; only abuse cases surface them.
export const findChance = (t, f) => {
  if (t.kind === 'logic') return f.abuse ? 0.75 : f.p.logic;
  return f.boundary && t.boundary ? f.boundary : f.p[t.kind];
};

export function find(ts, draws, f) {
  let found = 0;
  let missedLoss = 0;
  ts.forEach((t, i) => {
    if (draws[i] < findChance(t, f)) found++;
    else missedLoss += loss(t);
  });
  return { found, missedLoss: Math.round(missedLoss) };
}

// Same seeds and draw order as the book's demo, part 2 of 3.
export function realThreats() {
  const ts = threats(mulberry32(SEED), REAL);
  const rd = mulberry32(SEED + 1);
  return { ts, draws: ts.map(() => rd.next()) };
}

export const NAMES = {
  T36: 'an admin invite link that works for anyone, any number of times',
  T38: 'a coupon that applies twice from two tabs',
};

export function survey(ts, draws, f) {
  const seen = ts.map((t, i) => draws[i] < findChance(t, f));
  const kinds = KINDS.map((kind) => {
    const of = ts.filter((t) => t.kind === kind);
    return {
      kind,
      n: of.length,
      found: of.filter((t) => seen[ts.indexOf(t)]).length,
      missedLoss: Math.round(of.filter((t) => !seen[ts.indexOf(t)]).reduce((s, t) => s + loss(t), 0)),
    };
  });
  const missed = ts.filter((_, i) => !seen[i]).sort((a, b) => loss(b) - loss(a));
  const total = Math.round(ts.reduce((s, t) => s + loss(t), 0));
  return { ...find(ts, draws, f), total, kinds, missed, logic: kinds.find((k) => k.kind === 'logic') };
}

const k$ = (n) => `$${Math.round(n)}k`;
const pct = (p) => `${Math.round(p * 100)}%`;

function table(kinds) {
  const rows = kinds.map((k) => `<tr>
      <th scope="row" class="dk-text-left dk-fw-400 dk-p-4-6 dk-border-b">${k.kind}</th>
      <td class="dk-p-4-6 dk-border-b dk-tabular${k.found === 0 ? ' dk-bad' : ''}">${k.found} of ${k.n}</td>
      <td class="dk-p-4-6 dk-border-b dk-tabular">${k$(k.missedLoss)}</td></tr>`).join('');
  return `<table class="dk-w-full dk-collapse dk-m-t10 dk-fs-13">
    <caption class="dk-text-left dk-fs-12 dk-muted dk-m-b4">By kind of threat</caption>
    <thead><tr>
      <th scope="col" class="dk-text-left dk-p-4-6 dk-border-b">Kind</th>
      <th scope="col" class="dk-text-left dk-p-4-6 dk-border-b">Found</th>
      <th scope="col" class="dk-text-left dk-p-4-6 dk-border-b">Missed, a year</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
}

function misses(list) {
  const top = list.slice(0, 3).map((t) => `<li class="dk-p-6-0 dk-border-t dk-break">
      <strong>${t.id}, ${t.kind}</strong>${NAMES[t.id] ? `: ${NAMES[t.id]}` : ''}
      <span class="dk-block dk-fs-12 dk-muted">${pct(t.likelihood)} a year &times; ${k$(t.impact)} = ${k$(loss(t))} a year</span></li>`).join('');
  return `<p class="dk-m-t10 dk-fs-13 dk-fw-700">Largest threats missed</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15">${top}</ul>`;
}

function run(vp, mode, ui) {
  const { ts, draws } = realThreats();
  const f = mode === 'broken' ? FINDERS[0] : ui.abuse ? FINDERS[2] : FINDERS[1];
  const r = survey(ts, draws, f);
  const other = mode === 'broken' ? survey(ts, draws, FINDERS[2]) : survey(ts, draws, FINDERS[0]);
  const tone = mode === 'broken' ? 'bad' : ui.abuse ? 'ok' : 'warn';
  const inj = (s) => s.kinds.find((k) => k.kind === 'injection');
  vp.querySelector('[data-out]').innerHTML = `${status(`Found ${r.found} of ${REAL} threats, and ${r.logic.found} of ${r.logic.n} logic flaws.`, tone)} The ${REAL - r.found} missed carry ${k$(r.missedLoss)} a year of expected loss, of ${k$(r.total)} for all ${REAL}.`;
  vp.querySelector('[data-detail]').innerHTML = `
    ${table(r.kinds)}
    ${misses(r.missed)}
    <p class="dk-m-t10 dk-fs-13 dk-muted">${mode === 'broken'
      ? `Drawing the data flows and writing abuse cases with product finds ${other.found} and misses ${k$(other.missedLoss)}.`
      : `The Top 10 checklist found ${other.found} and missed ${k$(other.missedLoss)}. It found more injection threats, though: ${inj(other).found} of ${inj(other).n} against ${inj(r).found}.`}</p>`;
  ui.ran = true;
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${REAL} real threats sit in one SaaS frontend: a single-page app, a backend for frontend, six third-party scripts, file uploads and a widget customers embed. ${fixed
      ? "The team draws how data moves through the app, marks each trust boundary, and asks STRIDE's six questions wherever data crosses one."
      : 'The team walks the OWASP Top 10 and asks, for each category, whether it applies here.'}</p>
    ${fixed ? `<label class="dk-flex dk-items-center dk-gap-8 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-abuse${ui.abuse ? ' checked' : ''}><span class="dk-flex-1 dk-min-w-0">Add abuse cases written with product</span></label>` : ''}
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Look for threats', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-lh-15" data-detail></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => run(vp, mode, ui));
  if (fixed) {
    vp.querySelector('[data-abuse]').addEventListener('change', (e) => {
      ui.abuse = e.target.checked;
      run(vp, mode, ui);
    });
  }
  if (ui.ran) run(vp, mode, ui);
}

export function initDemo(root) {
  const ui = { abuse: true, ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
