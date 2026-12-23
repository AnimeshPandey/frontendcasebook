import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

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

export const CLASSES = [
  { name: 'session tokens', perYear: 1_000_000, shelf: 1 / 365 },
  { name: 'order history', perYear: 100_000, shelf: 3 },
  { name: 'private messages', perYear: 100_000, shelf: 10 },
  { name: 'health records', perYear: 10_000, shelf: 30 },
];

// Years until a quantum computer arrives: an assumed distribution.
export function quantumYears(rng, n) {
  return Array.from({ length: n }, () => 8 + -Math.log(1 - rng.next()) * 12);
}

export const PLANS = [
  { how: 'wait for defaults (edge in year 3, origin in year 8)', edge: 3, origin: 8, appLayer: false },
  { how: 'hybrid key agreement at the CDN now', edge: 0, origin: 8, appLayer: false },
  { how: 'plus post-quantum TLS to the origin in year 1', edge: 0, origin: 1, appLayer: false },
  { how: 'plus app-layer hybrid encryption for messages and health records', edge: 0, origin: 1, appLayer: true },
];

export const ORIGIN_RECORDED = 0.2;

const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

// Edge traffic is always recordable; origin traffic 1 time in 5.
export function exposed(c, p, q) {
  if (p.appLayer && c.shelf >= 10) return 0;
  const from = Math.max(0, q - c.shelf);
  const edge = overlap(from, Infinity, 0, p.edge);
  const origin = overlap(from, Infinity, p.edge, p.origin) * ORIGIN_RECORDED;
  return c.perYear * (edge + origin);
}

export function harvest(qs, p) {
  return CLASSES.map((c) => Math.round(qs.reduce((s, q) => s + exposed(c, p, q), 0) / qs.length));
}

export const KEM = { clientShare: 1184 + 32, serverShare: 1088 + 32 };
export const PQ_CERTS = 9_000;

export const TLS = [
  { how: 'X25519 and ECDSA certificates', bytes: 0, slow: 0, resumed: 0 },
  { how: 'hybrid X25519MLKEM768', bytes: KEM.clientShare + KEM.serverShare - 64, slow: 0.04, resumed: 0 },
  { how: 'plus ML-DSA certificate chains', bytes: KEM.clientShare + KEM.serverShare - 64 + PQ_CERTS, slow: 0.19, resumed: 0 },
  { how: 'plus connection reuse and session resumption', bytes: KEM.clientShare + KEM.serverShare - 64 + PQ_CERTS, slow: 0.19, resumed: 0.65 },
];

// Resumed handshakes skip certificates but still carry the key shares.
export function handshakes(rng, n, t) {
  const extra = [];
  let bytes = 0;
  for (let i = 0; i < n; i++) {
    const base = 2 * (20 + -Math.log(1 - rng.next()) * 60);
    const resumed = rng.next() < t.resumed;
    const slow = resumed ? Math.min(t.slow, 0.04) : t.slow;
    extra.push(base * slow);
    bytes += resumed ? Math.min(t.bytes, KEM.clientShare + KEM.serverShare - 64) : t.bytes;
  }
  extra.sort((a, b) => a - b);
  return {
    kb: Math.round(bytes / n / 100) / 10,
    meanMs: Math.round((extra.reduce((s, x) => s + x, 0) / n) * 10) / 10,
    p95Ms: Math.round(extra[Math.floor(n * 0.95)] * 10) / 10,
  };
}

export const b64 = (n) => Math.floor(n / 3) * 4 + (n % 3 === 0 ? 0 : (n % 3) + 1);
export const COOKIE_LIMIT = 4096;
const CLAIMS = 300;

export const TOKENS = [
  { how: 'JWT signed with ES256', header: 27, sig: 64, quantumSafe: false },
  { how: 'JWT signed with ML-DSA-44', header: 31, sig: 2420, quantumSafe: true },
  { how: 'JWT signed with ML-DSA-65', header: 31, sig: 3309, quantumSafe: true },
  { how: 'opaque session ID, session on the server', header: 0, sig: 0, quantumSafe: true },
  { how: 'token with an HMAC-SHA256 tag', header: 27, sig: 32, quantumSafe: true },
];

export function tokenBytes(t) {
  if (t.header === 0) return b64(32);
  return b64(t.header) + 1 + b64(CLAIMS) + 1 + b64(t.sig);
}

// Every same-site request carries the cookie.
export function tokens(rng, pageLoads, t, name = 'session') {
  const value = tokenBytes(t);
  const cookies = Math.ceil((value + name.length + 3) / COOKIE_LIMIT);
  const header = value + cookies * (name.length + 3);
  let requests = 0;
  for (let i = 0; i < pageLoads; i++) requests += 20 + Math.floor(rng.next() * 100);
  return { bytes: value, cookies, gbPerMillion: Math.round(((requests * header) / pageLoads) * 1e6 / 1e8) / 10, quantumSafe: t.quantumSafe };
}

export const arrivals = () => quantumYears(mulberry32(140), 2_000);
export const hybridCost = () => handshakes(mulberry32(1401), 100_000, TLS[1]);

export function median(qs) {
  const s = [...qs].sort((a, b) => a - b);
  return (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

const fmt = (n) => n.toLocaleString('en-US');
const SHELF = ['a day', '3 years', '10 years', '30 years'];
const BAR = 16;

// Bars repeat the numbers beside them, so they stay out of the accessibility tree.
function bar(n, max) {
  if (!max) return '';
  const k = n ? Math.max(1, Math.round((n / max) * BAR)) : 0;
  return `<span class="dk-mono" aria-hidden="true" data-no-mark><span class="dk-bad">${'█'.repeat(k)}</span><span class="dk-muted">${'░'.repeat(BAR - k)}</span></span>`;
}

function rows(got, base) {
  return `<ul class="dk-list-none dk-m-t10 dk-p-0">${CLASSES.map((c, i) => `
    <li class="dk-p-6-0 dk-border-t dk-break"><strong>${c.name}</strong> <span class="dk-muted">secret for ${SHELF[i]}</span><br>
      ${bar(got[i], base[i])} <span class="dk-tabular">${fmt(got[i])}</span> <span class="dk-fs-12 dk-muted">${base[i] ? `of ${fmt(base[i])} if the team waits for defaults` : 'even if the team waits for defaults'}</span></li>`).join('')}</ul>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">An adversary records every browser connection to the pharmacy's CDN and 1 in 5 of the CDN's connections to the origin, then waits for a quantum computer. ${fixed
      ? 'The CDN uses hybrid key agreement with browsers from today. The origin hop moves to it in year 1, and the app encrypts messages and health records in the browser before they are sent.'
      : 'The CDN uses hybrid key agreement with browsers from today. Behind it, the CDN still reaches the origin with X25519 alone until year 8, when the origin gets the new default.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Wait for the quantum computer', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const qs = arrivals();
    const [wait, edge, origin, all] = PLANS.map((p) => harvest(qs, p));
    const got = fixed ? all : edge;
    const left = got[2] + got[3];
    vp.querySelector('[data-out]').innerHTML = `${status(left ? `${fmt(got[2])} private messages and ${fmt(got[3])} health records can be read while still secret.` : 'No private message or health record can be read while still secret.', left ? 'bad' : 'ok')} Averaged over ${fmt(qs.length)} guesses at the year the computer arrives, from year ${Math.min(...qs).toFixed(1)}, half of them by year ${median(qs).toFixed(1)}.`;
    const cost = fixed ? hybridCost() : null;
    vp.querySelector('[data-detail]').innerHTML = `
      ${rows(got, wait)}
      <p class="dk-m-t8">${fixed
        ? `Moving the origin hop alone leaves ${fmt(origin[2])} messages and ${fmt(origin[3])} health records, sent over the old hop during the first year and still secret when the computer arrives. Encrypting them in the app covers those. In ${fmt(100_000)} modelled handshakes, hybrid key agreement adds ${cost.kb} kB and ${cost.meanMs} ms on average, and 1 handshake in 20 adds more than ${cost.p95Ms} ms.`
        : `All ${fmt(edge[2])} messages went over the origin hop. The CDN change halved them, and a check from the browser only ever sees the CDN. Session tokens stay at ${edge[0]}: they expire long before any arrival date.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
