import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const REQUESTS = 10000;
export const TTL = 60;
export const SEED = 7200;
export const APP_SHARE = 0.7;
export const SITES = ['app', 'admin'];
export const ORIGIN = { app: 'https://app.example.com', admin: 'https://admin.example.com' };
const NAME = { app: 'the app', admin: 'the admin console' };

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
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

// The book's model, same draws, so the counts match chapter 72.
export function sharedCache(rng, requests, ttl, varyOrigin) {
  const cache = new Map();
  let hits = 0;
  let blocked = 0;
  for (let t = 0; t < requests; t++) {
    const origin = ORIGIN[SITES[rng.next() < APP_SHARE ? 0 : 1]];
    const key = varyOrigin ? `/api/config|${origin}` : '/api/config';
    const entry = cache.get(key);
    if (entry && entry.until > t) {
      hits++;
      if (entry.origin !== origin) blocked++;
      continue;
    }
    cache.set(key, { origin, until: t + ttl });
  }
  return { hits, blocked };
}

export function replay({ vary, wildcard = false }, requests = REQUESTS, ttl = TTL, rng = mulberry32(SEED)) {
  const cache = new Map();
  const r = { vary, requests, hits: 0, blocked: 0, misses: 0, events: [], by: {} };
  for (const s of SITES) r.by[s] = { requests: 0, hits: 0, blocked: 0, misses: 0 };
  for (let t = 0; t < requests; t++) {
    const site = SITES[rng.next() < APP_SHARE ? 0 : 1];
    const key = vary ? site : 'one';
    const entry = cache.get(key);
    r.by[site].requests++;
    if (entry && entry.until > t) {
      const kind = wildcard || entry.site === site ? 'read' : 'blocked';
      r.hits++;
      r.by[site].hits++;
      if (kind === 'blocked') {
        r.blocked++;
        r.by[site].blocked++;
      }
      r.events.push({ t, site, kind, copy: entry.site });
      continue;
    }
    cache.set(key, { site, until: t + ttl });
    r.misses++;
    r.by[site].misses++;
    r.events.push({ t, site, kind: 'miss', copy: site });
  }
  return r;
}

export function slice(r, k, size = TTL) {
  const ev = r.events.slice(k * size, k * size + size);
  const groups = new Map();
  for (const e of ev) {
    if (e.kind === 'miss') continue;
    const g = `${e.site}|${e.copy}`;
    if (!groups.has(g)) groups.set(g, { site: e.site, copy: e.copy, kind: e.kind, count: 0 });
    groups.get(g).count++;
  }
  const hits = ev.filter((e) => e.kind !== 'miss').length;
  return {
    from: k * size + 1,
    to: k * size + ev.length,
    misses: ev.filter((e) => e.kind === 'miss'),
    groups: [...groups.values()],
    hits,
    blocked: ev.filter((e) => e.kind === 'blocked').length,
  };
}

export const slices = (requests = REQUESTS, size = TTL) => Math.ceil(requests / size);
export const n = (x) => x.toLocaleString('en-US');
export const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;

const keyOf = (vary, site) => (vary ? `/api/config + Origin: ${ORIGIN[site]}` : '/api/config');

function summary(r, other) {
  if (!r.blocked) {
    return `${status(`0 of ${n(r.hits)} cache hits were blocked.`, 'ok')} The cache kept one copy per origin and sent ${n(r.misses)} of ${n(r.requests)} requests to the API, against ${n(other.misses)} without Vary. Its hit rate is ${pct(r.hits, r.requests)}.`;
  }
  const a = r.by.admin;
  const p = r.by.app;
  return `${status(`${n(r.blocked)} of ${n(r.hits)} cache hits were blocked (${pct(r.blocked, r.hits)}).`, 'bad')} The admin console failed on ${n(a.blocked)} of its ${n(a.requests)} requests (${pct(a.blocked, a.requests)}), and the app on ${n(p.blocked)} of ${n(p.requests)} (${pct(p.blocked, p.requests)}). The cache counted a ${pct(r.hits, r.requests)} hit rate.`;
}

function sliceLine(s) {
  return `Requests ${n(s.from)} to ${n(s.to)}: ${s.blocked} of ${s.hits} hits blocked.`;
}

const li = (items) => items.map((x, i) => `<li class="dk-p-4-0 dk-border-t dk-break${i === items.length - 1 ? ' dk-border-b' : ''}">${x}</li>`).join('');

function detail(r, s) {
  const sites = SITES.map((site) => {
    const b = r.by[site];
    return `${ORIGIN[site]}: ${n(b.requests)} requests, ${n(b.hits)} cache hits, ${b.blocked ? status(`${n(b.blocked)} blocked`, 'bad') : status('0 blocked', 'ok')}`;
  });
  sites.push(`Sent to the API: ${n(r.misses)} of ${n(r.requests)}, and every one came back naming the right origin`);
  const misses = s.misses.map((m) => `Request ${n(m.t + 1)}, from ${NAME[m.site]}: a miss. The API answers with Access-Control-Allow-Origin: ${ORIGIN[m.site]}, and the cache stores that copy under ${keyOf(r.vary, m.site)}.`);
  const groups = s.groups.map((g) => `${g.count} ${g.count === 1 ? 'hit' : 'hits'} from ${NAME[g.site]} on the copy that names ${ORIGIN[g.copy]}: ${g.kind === 'read' ? status('read', 'ok') : status('blocked by the browser', 'bad')}`);
  return `
    <ul class="dk-list-none dk-m-t10 dk-p-0">${li(sites)}</ul>
    <p class="dk-m-t10 dk-fs-12 dk-muted">Requests ${n(s.from)} to ${n(s.to)}:</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${li([...misses, ...groups])}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: ${n(r.requests)} requests for /api/config, ${APP_SHARE * 100}% from the app and the rest from the admin console, drawn at random with a fixed seed. A stored copy lasts ${TTL} requests.</p>`;
}

function setup(vp, vary) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Two sites read their settings from api.example.com. The API copies each allowed Origin into Access-Control-Allow-Origin, and a shared cache in front of it keeps each copy for ${TTL} requests. ${vary
      ? 'The API also sends Vary: Origin, so the cache keys each copy by URL and Origin.'
      : 'The response has no Vary header, so the cache keys it by URL alone.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`Send ${n(REQUESTS)} requests`, 'data-run', true)}${btn(`Next ${TTL} requests`, 'data-next')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const box = vp.querySelector('[data-detail]');
  const other = replay({ vary: !vary });
  let r = null;
  let k = 0;
  const play = () => {
    const s = slice(r, k);
    out.innerHTML = `${summary(r, other)} ${sliceLine(s)}`;
    box.innerHTML = detail(r, s);
  };
  vp.querySelector('[data-run]').addEventListener('click', () => {
    r = replay({ vary });
    k = 0;
    play();
  });
  vp.querySelector('[data-next]').addEventListener('click', () => {
    if (r) k = (k + 1) % slices();
    else r = replay({ vary });
    play();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
