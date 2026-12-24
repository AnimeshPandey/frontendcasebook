import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's seeded generator (mulberry32), so the counts match chapter 124.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 65% on Chrome, where 5% block third-party cookies; the rest on Safari or Firefox, which block or partition them.
export function readers(rng, n) {
  return Array.from({ length: n }, () => {
    const chrome = rng() < 0.65;
    const blocked = rng() < 0.05;
    return { chrome, blocks: !chrome || blocked, signedIn: rng() < 0.7, sites: 1 + Math.floor(6 * rng()) };
  });
}

// mode: 'cookie' reads its own cookie, 'partitioned' keeps one per blog, 'access' asks for storage access on a click.
export function visit(r, mode) {
  if (mode === 'cookie') return { signedOut: r.blocks ? r.sites : 0, signIns: r.blocks || r.signedIn ? 0 : 1, prompts: 0 };
  if (mode === 'partitioned') return { signedOut: 0, signIns: r.sites, prompts: 0 };
  return { signedOut: 0, signIns: r.signedIn ? 0 : 1, prompts: r.blocks ? r.sites : 0 };
}

export function day(rs, mode) {
  const t = { readers: rs.length, visits: 0, signedOut: 0, signIns: 0, prompts: 0, signedInReaders: 0, strangers: 0 };
  for (const r of rs) {
    const v = visit(r, mode);
    t.visits += r.sites;
    t.signedOut += v.signedOut;
    t.signIns += v.signIns;
    t.prompts += v.prompts;
    if (r.signedIn) t.signedInReaders++;
    if (r.signedIn && v.signedOut) t.strangers++;
  }
  return { ...t, pct: (100 * t.signedOut) / t.visits, perReader: (t.signIns + t.prompts) / t.readers };
}

export const READERS = readers(mulberry32(1241), 10000);
export const SAMPLE = [1, 3, 16];

const n = (x) => x.toLocaleString('en-US');
const plural = (k, word) => `${n(k)} ${word}${k === 1 ? '' : 's'}`;
const browser = (r) => (r.chrome ? (r.blocks ? 'Chrome with third-party cookies blocked' : 'Chrome') : 'Safari or Firefox');
const who = (i) => {
  const r = READERS[i];
  return `Reader ${i + 1}: ${browser(r)}, ${r.signedIn ? 'signed in on the comments site' : 'never signed in'}, reads ${plural(r.sites, 'blog')}`;
};

function trace(i, mode) {
  const r = READERS[i];
  const v = visit(r, mode);
  if (mode === 'cookie') {
    if (v.signedOut) return status(`signed out on ${v.signedOut} of ${r.sites}${r.signedIn ? '' : ', and signing in changes nothing'}`, 'bad');
    return status(`signed in on ${r.sites} of ${r.sites}${v.signIns ? ' after 1 sign-in' : ''}`, 'ok');
  }
  const cost = [v.signIns && plural(v.signIns, 'sign-in'), v.prompts && plural(v.prompts, 'browser prompt')].filter(Boolean).join(' and ') || 'nothing asked';
  return status(`${mode === 'partitioned' ? 'Partitioned cookie' : 'Storage access'}: ${cost}`, v.signIns + v.prompts ? 'warn' : 'ok');
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A comments box sits in an iframe from comments.example on every blog that embeds it. ${fixed
      ? 'Two fixes: a partitioned cookie, kept separately for each blog, or a "Sign in to comment" button that asks the browser for the box\'s own cookie.'
      : 'It knows readers by the session cookie set on comments.example when they signed in there.'}</p>
    <div class="dk-mt-8">${btn('Load 10,000 readers', 'data-run')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const modes = fixed ? ['partitioned', 'access'] : ['cookie'];
    const items = SAMPLE.map((i) => `<li class="dk-p-6-0 dk-border-t">${who(i)}<br>${modes.map((m) => trace(i, m)).join('<br>')}</li>`).join('');
    const c = day(READERS, 'cookie');
    const p = day(READERS, 'partitioned');
    const a = day(READERS, 'access');
    const api = typeof document.requestStorageAccess === 'function' ? 'has' : 'does not have';
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-list-none dk-m-0 dk-p-0">${items}</ul>
      <p class="dk-m-t8">${n(c.readers)} readers make ${n(c.visits)} visits to blogs with the box. ${fixed
        ? `With a partitioned cookie, ${status(`${n(p.signedOut)} visits show signed out`, 'ok')}, and readers sign in ${n(p.signIns)} times, once on each blog they read: ${p.perReader.toFixed(2)} per reader. With storage access on a click, ${status(`${n(a.signedOut)} visits show signed out`, 'ok')}, with ${n(a.signIns)} sign-ins on comments.example and ${n(a.prompts)} browser prompts: ${a.perReader.toFixed(2)} per reader.`
        : `${status(`${n(c.signedOut)} of them show signed out (${c.pct.toFixed(1)}%)`, 'bad')}, and ${n(c.strangers)} of the ${n(c.signedInReaders)} readers who signed in are strangers to the box. ${n(c.signIns)} sign-ins: ${c.perReader.toFixed(2)} per reader.`}</p>
      <p class="dk-m-t6 dk-fs-12 dk-muted">The browser you are using now ${api} document.requestStorageAccess().</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
