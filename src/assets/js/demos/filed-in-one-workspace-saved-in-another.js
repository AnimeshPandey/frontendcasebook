import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SEED = 97;
export const SESSIONS = 1000;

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
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export const STRATEGIES = [
  { name: 'tenant in a cookie, cache keys without tenant', label: 'Keys without the workspace', cookie: true, keyed: false, clear: false },
  { name: 'tenant in a cookie, clear caches on switch', label: 'Clear caches on a switch', cookie: true, keyed: false, clear: true },
  { name: 'tenant in a cookie, tenant in cache keys', label: 'Workspace in the keys', cookie: true, keyed: true, clear: false },
  { name: 'tenant in the URL, tenant in cache keys', label: 'Workspace in the URL and keys', cookie: false, keyed: true, clear: false },
];
export const FIXED = 3;

// The book's model, same draws, so the counts match chapter 97.
export function sessions(rng, n, length = 40) {
  return Array.from({ length: n }, () => {
    const tenants = Array.from({ length: rng.int(2, 4) }, (_, i) => `t${rng.int(0, 999)}x${i}`);
    const tabs = rng.next() < 0.3 ? 2 : 1;
    const actions = Array.from({ length }, () => {
      const r = rng.next();
      const tab = rng.int(0, tabs - 1);
      if (r < 0.7) return { tab, kind: 'view', resource: rng.int(0, 11), tenant: '' };
      if (r < 0.8) return { tab, kind: 'write', resource: rng.int(0, 11), tenant: '' };
      return { tab, kind: 'switch', resource: 0, tenant: tenants[rng.int(0, tenants.length - 1)] };
    });
    return { tenants, tabs, actions };
  });
}

export function run(s, st, log) {
  const tabs = Array.from({ length: s.tabs }, (_, i) => ({ tenant: s.tenants[i % s.tenants.length], cache: new Map() }));
  let cookie = tabs[tabs.length - 1].tenant;
  const r = { views: 0, leaks: 0, writes: 0, wrongWrites: 0, hits: 0, entries: 0, fromCache: 0 };
  for (const a of s.actions) {
    const tab = tabs[a.tab];
    if (a.kind === 'switch') {
      tab.tenant = a.tenant;
      if (st.cookie) cookie = a.tenant;
      if (st.clear) tab.cache.clear();
      log?.push({ kind: 'switch', tab: a.tab, tenant: a.tenant, cookie, cleared: st.clear });
      continue;
    }
    const served = st.cookie ? cookie : tab.tenant;
    if (a.kind === 'write') {
      r.writes++;
      if (served !== tab.tenant) r.wrongWrites++;
      log?.push({ kind: 'write', tab: a.tab, tenant: tab.tenant, cookie, served });
      continue;
    }
    r.views++;
    const key = st.keyed ? `${tab.tenant}/${a.resource}` : `${a.resource}`;
    const cached = tab.cache.get(key);
    const stale = cached !== undefined && cached !== tab.tenant;
    if (stale || served !== tab.tenant) r.leaks++;
    if (stale && served === tab.tenant) r.fromCache++;
    if (cached === tab.tenant) r.hits++;
    log?.push({ kind: 'view', tab: a.tab, tenant: tab.tenant, cookie, served, cached });
    tab.cache.set(key, served);
  }
  r.entries = tabs.reduce((n, t) => n + t.cache.size, 0);
  return r;
}

const ZERO = { views: 0, leaks: 0, writes: 0, wrongWrites: 0, hits: 0, entries: 0, fromCache: 0 };
const add = (a, b) => Object.fromEntries(Object.keys(ZERO).map((k) => [k, a[k] + b[k]]));

export const bookSessions = () => sessions(mulberry32(SEED), SESSIONS);

export function totals(st, ss = bookSessions()) {
  const all = { ...ZERO, sessions: ss.length, twoTabSessions: 0, twoTab: { ...ZERO } };
  for (const s of ss) {
    const r = run(s, st);
    Object.assign(all, add(all, r));
    if (s.tabs === 2) {
      all.twoTabSessions++;
      all.twoTab = add(all.twoTab, r);
    }
  }
  return all;
}

// Cosima opened Harbour in tab 1, then Lumen in tab 2.
export const COSIMA = {
  tenants: ['harbour', 'lumen'],
  tabs: 2,
  actions: [
    { tab: 1, kind: 'view', resource: 0, tenant: '' },
    { tab: 0, kind: 'view', resource: 0, tenant: '' },
    { tab: 0, kind: 'write', resource: 0, tenant: '' },
    { tab: 0, kind: 'switch', resource: 0, tenant: 'harbour' },
    { tab: 0, kind: 'view', resource: 0, tenant: '' },
    { tab: 1, kind: 'view', resource: 0, tenant: '' },
    { tab: 1, kind: 'write', resource: 0, tenant: '' },
  ],
};

export function cosima(st) {
  const log = [];
  const r = run(COSIMA, st, log);
  return { ...r, log };
}

export const n = (x) => x.toLocaleString('en-US');
export const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;
const name = (t) => t[0].toUpperCase() + t.slice(1);
const keyOf = (st, t) => (st.keyed ? `['issues', '${t}', { status: 'open' }]` : "['issues', { status: 'open' }]");
const mono = (x) => `<span class="dk-mono dk-fs-12 dk-break">${x}</span>`;

export function stepText(e, i, st) {
  const where = `<strong>Step ${i + 1}, tab ${e.tab + 1} (${name(e.tenant)}):</strong>`;
  const ask = st.cookie ? `The cookie says ${name(e.cookie)}.` : `The request names ${name(e.tenant)}, from the tab's URL.`;
  if (e.kind === 'switch') {
    const moved = st.cookie ? `The cookie now says ${name(e.cookie)}, in both tabs.` : `Tab ${e.tab + 1}'s URL is /${e.tenant}/issues; tab 2 keeps its own.`;
    return `${where} Cosima picks ${name(e.tenant)} again in the switcher. ${moved}${e.cleared ? ` Tab ${e.tab + 1}'s cache is cleared.` : ''}`;
  }
  if (e.kind === 'write') {
    const saved = e.served === e.tenant ? status(`Saved in ${name(e.served)}`, 'ok') : status(`Saved in ${name(e.served)} instead of ${name(e.tenant)}`, 'bad');
    return `${where} files an issue. ${ask} ${saved}`;
  }
  const key = mono(keyOf(st, e.tenant));
  const cache = e.cached === undefined ? `Nothing is cached under ${key}.` : `${key} already holds ${name(e.cached)}'s rows, shown at once.`;
  const staleRows = e.cached !== undefined && e.cached !== e.tenant;
  const wrong = staleRows ? e.cached : e.served !== e.tenant ? e.served : null;
  const when = staleRows && e.served === e.tenant ? ' until the refetch landed' : !staleRows && e.cached !== undefined && wrong ? ' once the refetch landed' : '';
  const result = wrong
    ? status(`Showed ${name(wrong)}'s rows in the ${name(e.tenant)} tab${when}`, 'bad')
    : status(`Showed ${name(e.tenant)}'s own rows`, 'ok');
  return `${where} opens the issue list. ${cache} ${ask} The server sends ${name(e.served)}'s rows. ${result}`;
}

const li = (items) => items.map((x, i) => `<li class="dk-p-6-0 dk-border-t dk-break${i === items.length - 1 ? ' dk-border-b' : ''}">${x}</li>`).join('');

function playSummary(r) {
  const tone = r.leaks || r.wrongWrites ? 'bad' : 'ok';
  return `${status(`${r.leaks} of ${r.views} list renders showed the other workspace's rows, and ${r.wrongWrites} of ${r.writes} new issues were saved in the other workspace.`, tone)}`;
}

function sessionLine(st, t, current) {
  const head = `<strong>${st.label}${current ? ' (this version)' : ''}</strong>`;
  const server = t.leaks - t.fromCache;
  const why = t.leaks ? `: ${n(server)} answered for the cookie's workspace, ${n(t.fromCache)} from the cache` : '';
  return `<div class="${current ? 'dk-bg-surface-2 dk-p-4-6 dk-r-6' : ''}">${head}<br>${n(t.leaks)} of ${n(t.views)} renders wrong${why}. ${n(t.wrongWrites)} of ${n(t.writes)} writes in the wrong workspace. ${pct(t.hits, t.views)} cache hits, ${n(t.entries)} entries kept.</div>`;
}

function sessionNote(st, t) {
  if (!t.leaks && !t.wrongWrites) {
    return `No render and no write crossed workspaces, with one tab or two. The cost is memory: ${n(t.entries)} cache entries kept at the end.`;
  }
  const oneTab = t.leaks - t.twoTab.leaks;
  const part = (a, b, noun) => (a === b ? `all ${n(b)} ${noun}` : `${n(a)} of the ${n(b)} ${noun}`);
  const both = `${part(t.twoTab.wrongWrites, t.wrongWrites, 'writes in the wrong workspace')}, and ${part(t.twoTab.leaks, t.leaks, 'wrong renders')}`;
  return `${both[0].toUpperCase()}${both.slice(1)}, came from the ${n(t.twoTabSessions)} sessions with two tabs open. ${oneTab ? `The other ${n(oneTab)} were old rows shown after a switch in a single tab.` : 'With one tab, the cookie always matches the tab.'}`;
}

function setup(vp, fixed) {
  let pick = fixed ? FIXED : 0;
  let shown = null;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? 'Each tab reads its workspace from its own URL, every request names it, and every cache key holds it. Tab 1 is at /harbour/issues, tab 2 at /lumen/issues.'
      : 'The switcher writes the workspace into a cookie, and the server reads that cookie on every request. Cosima opened Harbour in tab 1, then Lumen in tab 2, so the cookie says Lumen.'}</p>
    ${fixed ? '' : `<fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">Fix tried</legend>
      ${STRATEGIES.slice(0, FIXED).map((st, i) => `<label class="dk-flex dk-items-center dk-gap-6 dk-fs-13 dk-pointer"><input type="radio" name="mt-fix" value="${i}"${i === pick ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">${st.label}</span></label>`).join('')}
    </fieldset>`}
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Play the seven steps', 'data-run', true)}${btn(`Run ${n(SESSIONS)} sessions`, 'data-sessions')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  const play = () => {
    const st = STRATEGIES[pick];
    const r = cosima(st);
    out.innerHTML = playSummary(r);
    box.innerHTML = `<ul class="dk-list-none dk-m-t8 dk-p-0">${li(r.log.map((e, i) => stepText(e, i, st)))}</ul>`;
  };
  const replay = () => {
    const ss = bookSessions();
    const all = STRATEGIES.map((st) => totals(st, ss));
    const t = all[pick];
    out.innerHTML = `${status(`${n(t.leaks)} of ${n(t.views)} renders showed another workspace's rows, and ${n(t.wrongWrites)} of ${n(t.writes)} writes went to the wrong one.`, t.leaks || t.wrongWrites ? 'bad' : 'ok')} ${sessionNote(STRATEGIES[pick], t)}`;
    box.innerHTML = `
      <ul class="dk-list-none dk-m-t8 dk-p-0">${li(STRATEGIES.map((st, i) => sessionLine(st, all[i], i === pick)))}</ul>
      <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: ${n(SESSIONS)} sessions of 40 actions (views, writes and switches) by people in 2 to 4 workspaces, ${n(t.twoTabSessions)} of them with two tabs open, drawn with a fixed seed.</p>`;
  };
  const show = (what) => {
    shown = what;
    (what === 'play' ? play : replay)();
  };
  vp.querySelector('[data-run]').addEventListener('click', () => show('play'));
  vp.querySelector('[data-sessions]').addEventListener('click', () => show('sessions'));
  for (const radio of vp.querySelectorAll('[name="mt-fix"]')) {
    radio.addEventListener('change', () => {
      pick = Number(radio.value);
      if (shown) show(shown);
      else out.textContent = `Fix tried: ${STRATEGIES[pick].label}.`;
    });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
