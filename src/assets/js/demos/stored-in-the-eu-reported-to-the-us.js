import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const TOOLS = [
  { name: 'product analytics', eu: true, personal: 0.2 },
  { name: 'error tracking', eu: true, personal: 0.3 },
  { name: 'session replay', eu: false, personal: 0.8 },
  { name: 'performance monitoring', eu: true, personal: 0.1 },
  { name: 'feature flags', eu: true, personal: 1 },
  { name: 'support chat', eu: false, personal: 0.05 },
];
const CARRIES = ['an id in the page URL', 'an email in the error message', 'text typed into a form', 'an id in the page URL', 'the user id used for targeting', "the user's name"];

export const TELEMETRY = [
  { how: 'every tool on its default US region', euRegion: false, scrub: false, collector: false },
  { how: 'the EU region of every tool that has one', euRegion: true, scrub: false, collector: false },
  { how: 'plus scrubbing and masking in the browser before sending', euRegion: true, scrub: true, collector: false },
  { how: 'plus a first-party EU collector that replaces personal data with tokens', euRegion: true, scrub: false, collector: true },
];
export const BROKEN = TELEMETRY[0];
export const FIXED = TELEMETRY[3];
export const VIEWS = 100000;
export const SEED = 127;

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

// Draw order matches the book, so the seed gives its counts.
export function views(rng, n) {
  return Array.from({ length: n }, () => ({ rolls: TOOLS.map(() => rng.next()), scrubMiss: rng.next(), collectorMiss: rng.next() }));
}

export function telemetry(vs, p) {
  let outside = 0;
  let errors = 0;
  let debuggable = 0;
  for (const v of vs) {
    TOOLS.forEach((t, i) => {
      const personal = v.rolls[i] < t.personal;
      if (t.name === 'error tracking') {
        errors++;
        if (!personal || p.collector || !p.scrub) debuggable++;
      }
      if (!personal || (p.euRegion && t.eu)) return;
      if (p.scrub && v.scrubMiss >= 0.05) return;
      if (p.collector && v.collectorMiss >= 0.01) return;
      outside++;
    });
  }
  return { outside: (outside / vs.length) * 1000, debuggable: (debuggable / errors) * 100 };
}

export function fate(v, i, p) {
  const t = TOOLS[i];
  if (v.rolls[i] >= t.personal) return 'none';
  if (p.euRegion && t.eu) return 'kept';
  if (p.scrub && v.scrubMiss >= 0.05) return 'scrubbed';
  if (p.collector && v.collectorMiss >= 0.01) return 'token';
  return 'left';
}

export function perTool(vs, p) {
  return TOOLS.map((t, i) => {
    const c = { none: 0, kept: 0, scrubbed: 0, token: 0, left: 0 };
    for (const v of vs) c[fate(v, i, p)]++;
    return { ...t, ...c };
  });
}

let drawn;
export const sample = () => (drawn ??= views(mulberry32(SEED), VIEWS));
export const model = (p) => ({ ...telemetry(sample(), p), tools: perTool(sample(), p) });
export const followIndex = (vs) => vs.findIndex((v) => [0, 1, 2].every((i) => v.rolls[i] < TOOLS[i].personal));

export const f1 = (x) => x.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const n = (x) => x.toLocaleString('en-US');
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const where = (t, p) => {
  const region = p.euRegion && t.eu ? 'its EU region' : t.eu ? 'its default US region' : 'the US, as it has no EU region';
  return p.collector ? `the team's EU collector, then ${region}` : region;
};
const list = (items) =>
  `<ul class="dk-list-none dk-m-t10 dk-p-0">${items.map((x, i) => `<li class="dk-p-4-0 dk-border-t dk-break${i === items.length - 1 ? ' dk-border-b' : ''}">${x}</li>`).join('')}</ul>`;
const tone = (left, p) => (left === 0 ? 'ok' : p.scrub || p.collector ? 'warn' : 'bad');

function toolRows(r, p) {
  return list(r.tools.map((t) => {
    const parts = [status(`${n(t.left)} events left the EU with personal data`, tone(t.left, p))];
    if (t.kept) parts.push(`${n(t.kept)} carried it and stayed in the EU`);
    if (t.scrubbed) parts.push(`${n(t.scrubbed)} scrubbed in the browser`);
    if (t.token) parts.push(`${n(t.token)} had it swapped for a token`);
    return `${cap(t.name)}, sent to ${where(t, p)}: ${parts.join(', ')}`;
  }));
}

function follow(p) {
  const vs = sample();
  const i = followIndex(vs);
  const v = vs[i];
  const text = {
    none: () => 'no personal data in this event',
    kept: () => status('carried it, and stayed in the EU', 'ok'),
    scrubbed: () => status('removed in the browser', 'warn'),
    token: () => status('swapped for a token in the EU before it was forwarded', 'ok'),
    left: () => status('left the EU with it', 'bad'),
  };
  const fates = TOOLS.map((_, k) => fate(v, k, p));
  const rows = TOOLS.map((t, k) => `${cap(t.name)}, sent to ${where(t, p)}${fates[k] === 'none' ? '' : `, carries ${CARRIES[k]}`}: ${text[fates[k]]()}`);
  const carried = fates.filter((x) => x !== 'none').length;
  const left = fates.filter((x) => x === 'left').length;
  return { i, rows, carried, left };
}

function setup(vp, p) {
  const fixed = p === FIXED;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15 dk-break">The app's database, files and backups are in Frankfurt. In the browser, each page view from an EU tenant sends one event to each of six tools. ${fixed
      ? "Every tool with an EU region uses it, and the browser sends all six events to the team's own collector in the EU, which swaps personal values for tokens and forwards the rest. Session replay and support chat have no EU region, so the collector forwards them to the US."
      : 'Every tool is on its default US region, as it was before the move.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`Send ${n(VIEWS)} page views`, 'data-run', true)}${btn('Follow one page view', 'data-one')}${btn('Compare all four setups', 'data-compare')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  const shares = TOOLS.map((t) => `${Math.round(t.personal * 100)}% for ${t.name}`).join(', ');
  const note = `<p class="dk-m-t8 dk-fs-12 dk-muted dk-break">The book's model: ${n(VIEWS)} page views drawn with a fixed seed. The chance an event carries personal data is ${shares}. Browser scrubbing misses 5% of personal values and the collector 1%.</p>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = model(p);
    const total = r.tools.reduce((s, t) => s + t.left, 0);
    const head = `${n(total)} events with personal data left the EU, ${f1(r.outside)} per 1,000 page views.`;
    out.innerHTML = fixed
      ? `${status(head, 'ok')} ${f1(r.debuggable)}% of error events still debuggable. The ones that left are personal values the collector missed, in the two tools it forwards to the US.`
      : `${status(head, 'bad')} ${f1(r.debuggable)}% of error events still debuggable. None of these requests passed through the servers in Frankfurt.`;
    box.innerHTML = toolRows(r, p) + note;
  });
  vp.querySelector('[data-one]').addEventListener('click', () => {
    const s = follow(p);
    out.innerHTML = `Page view ${n(s.i + 1)}, the first with personal data in its analytics, error and replay events: ${s.carried} of ${TOOLS.length} events carry personal data, and ${s.left ? status(`${s.left} left the EU with it`, 'bad') : status('none left the EU with it', 'ok')}.`;
    box.innerHTML = list(s.rows);
  });
  vp.querySelector('[data-compare]').addEventListener('click', () => {
    out.innerHTML = `The same ${n(VIEWS)} page views, sent through each of the book's four setups.`;
    box.innerHTML = list(TELEMETRY.map((c) => {
      const r = telemetry(sample(), c);
      const dbg = `${f1(r.debuggable)}% of error events debuggable`;
      return `${cap(c.how)}${c === p ? ' (this version)' : ''}: ${status(`${f1(r.outside)} per 1,000 views left the EU with personal data`, r.outside > 100 ? 'bad' : 'warn')}, ${r.debuggable < 100 ? status(dbg, 'bad') : dbg}`;
    })) + note;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, BROKEN),
    renderFixed: (vp) => setup(vp, FIXED),
  });
}
