import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const LOADS = 10000;
export const SEED = 32;
export const BOOT_MS = 60;
export const HANG_MS = 30000;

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

// The book's model (chapter 32), same draws, so the counts match its table.
export function navigations(rng, n) {
  return Array.from({ length: n }, () => {
    const r = rng.next();
    const net = r < 0.8 ? 'good' : r < 0.92 ? 'slow' : r < 0.97 ? 'lie-fi' : 'offline';
    const netMs = net === 'good' ? 150 + rng.next() * 300 : net === 'slow' ? 1500 + rng.next() * 1500 : net === 'offline' ? 50 : HANG_MS;
    return { net, netMs: Math.round(netMs), cold: rng.next() < 0.5, afterRelease: rng.next() < 0.2 };
  });
}

export const HTML_STRATEGIES = [
  { id: 'none', how: 'no service worker', kind: 'none', timeoutMs: Infinity, preload: false },
  { id: 'network', how: 'network-first, no timeout', kind: 'network', timeoutMs: Infinity, preload: false },
  { id: 'timeout', how: 'network-first, 3 s timeout to the cache', kind: 'network', timeoutMs: 3000, preload: false },
  { id: 'preload', how: 'network-first, 3 s timeout, navigation preload', kind: 'network', timeoutMs: 3000, preload: true },
  { id: 'cache', how: 'cache-first app shell', kind: 'cache', timeoutMs: Infinity, preload: false },
];
export const strategy = (id) => HTML_STRATEGIES.find((s) => s.id === id);

export function htmlLoad(v, s) {
  const fails = v.net === 'offline' || v.net === 'lie-fi';
  if (s.kind === 'none') return fails ? { ms: v.netMs, from: 'error' } : { ms: v.netMs, from: 'network' };
  const boot = v.cold ? BOOT_MS : 0;
  if (s.kind === 'cache') return { ms: boot + 20, from: 'cache' };
  const sent = s.preload ? 0 : boot;
  const giveUp = boot + s.timeoutMs;
  const answered = sent + v.netMs;
  if (!fails && answered <= giveUp) return { ms: Math.max(answered, boot), from: 'network' };
  return { ms: Math.min(answered, giveUp) + 20, from: 'cache' };
}

export function htmlRun(vs, s) {
  const r = vs.map((v) => htmlLoad(v, s));
  const ms = r.map((x) => x.ms).sort((a, b) => a - b);
  const at = (q) => Math.round(ms[Math.floor(ms.length * q)]);
  const lie = r.filter((x, i) => vs[i].net === 'lie-fi').map((x) => x.ms);
  return {
    p75: at(0.75),
    p99: at(0.99),
    errors: r.filter((x) => x.from === 'error').length,
    stale: r.filter((x, i) => x.from === 'cache' && vs[i].afterRelease).length,
    lieFi: { count: lie.length, min: Math.min(...lie), max: Math.max(...lie) },
  };
}

export function timeline(v, s) {
  const boot = v.cold ? BOOT_MS : 0;
  const steps = [[0, v.cold ? `The worker is stopped and needs ${BOOT_MS} ms to start.` : 'The worker is already running.']];
  if (s.kind === 'cache') {
    steps.push([boot, 'The worker reads the page from its cache. No request goes out for it.']);
  } else {
    const fails = v.net === 'offline' || v.net === 'lie-fi';
    const sent = s.preload ? 0 : boot;
    const giveUp = boot + s.timeoutMs;
    const answered = sent + v.netMs;
    const preload = v.cold ? 'the browser sends the request while the worker starts' : 'the browser sends the request as it hands the load to the worker';
    steps.push([sent, s.preload ? `Navigation preload: ${preload}.` : 'The worker sends the request.']);
    if (Number.isFinite(s.timeoutMs) && answered >= boot) steps.push([boot, `The worker starts a ${s.timeoutMs / 1000} s timer.`]);
    if (!fails && answered <= giveUp) steps.push([answered, 'The server answers.']);
    else if (answered > giveUp) steps.push([giveUp, `No answer after ${s.timeoutMs / 1000} s, so the worker stops waiting and reads its cache.`]);
    else if (v.net === 'offline') steps.push([answered, 'The request fails at once, because there is no connection, and the worker reads its cache.']);
    else steps.push([answered, `Nothing has come back, and after ${HANG_MS / 1000} s the browser gives up on the request. Only now does the worker read its cache.`]);
  }
  return { steps: steps.sort((a, b) => a[0] - b[0]), ...htmlLoad(v, s) };
}

let memo = null;
export const loads = () => (memo ??= navigations(mulberry32(SEED), LOADS));

export const n = (x) => x.toLocaleString('en-US');
const NETS = { 'lie-fi': 'on lie-fi, one bar and no answer', good: 'on a good network', slow: 'on a slow network', offline: 'offline, in the tunnel' };
const shown = (from, v) => (from === 'network' ? 'the page from the server' : v.afterRelease ? 'the cached page, from an older release' : 'the cached page');

function headline(id, r, none) {
  const lie = `${n(r.lieFi.count)} of the ${n(LOADS)} loads were on lie-fi`;
  if (id === 'network') return `${status(`p99 ${n(r.p99)} ms.`, 'bad')} ${lie}, and each showed a blank page for ${n(r.lieFi.min)} to ${n(r.lieFi.max)} ms before the cached ticket.`;
  if (id === 'timeout') return `${status(`p99 ${n(r.p99)} ms, p75 ${n(r.p75)} ms.`, 'warn')} ${lie}, and each showed the cached ticket within ${n(r.lieFi.max)} ms. Fast loads are slower than with no service worker (p75 ${n(none.p75)} ms).`;
  if (id === 'preload') return `${status(`p99 ${n(r.p99)} ms, p75 ${n(r.p75)} ms.`, 'ok')} ${lie}, and each showed the cached ticket within ${n(r.lieFi.max)} ms. Fast loads are as fast as with no service worker.`;
  return `${status(`p99 ${n(r.p99)} ms, and ${n(r.stale)} pages from an older release.`, 'warn')} Every load answers from the cache, so each of the ${n(r.stale)} loads that came after a release showed the old page.`;
}

function results(r, none) {
  const rows = [
    ['p75 load time', `${n(r.p75)} ms`],
    ['p99 load time', `${n(r.p99)} ms`],
    ['Error pages', n(r.errors)],
    ['Pages from an older release', n(r.stale)],
    ['Each lie-fi load', `${n(r.lieFi.min)} to ${n(r.lieFi.max)} ms`],
  ];
  return `<ul class="dk-list-none dk-m-t10 dk-p-0">${rows.map(([k, x]) => `<li class="dk-flex dk-wrap dk-between dk-gap-8 dk-p-4-0 dk-border-t"><span class="dk-min-w-0">${k}</span><span class="dk-fw-600 dk-tabular">${x}</span></li>`).join('')}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The same loads with no service worker: p75 ${n(none.p75)} ms, p99 ${n(none.p99)} ms, ${n(none.errors)} error pages.</p>`;
}

function trace(k, v, t) {
  const end = t.from === 'error' ? 'An error page.' : `On screen: ${shown(t.from, v)}.`;
  return `<p class="dk-m-t10 dk-fs-12 dk-muted">Load ${n(k + 1)} of ${n(LOADS)}: ${NETS[v.net]}${v.afterRelease ? ', just after a release' : ''}.</p>
    <ol class="dk-list-none dk-m-t4 dk-p-0">${t.steps.map(([at, text]) => `<li class="dk-p-4-0 dk-border-t"><span class="dk-fw-600 dk-tabular">${n(at)} ms</span>: ${text}</li>`).join('')}
      <li class="dk-p-4-0 dk-border-t dk-border-b"><span class="dk-fw-600 dk-tabular">${n(t.ms)} ms</span>: ${end}</li></ol>`;
}

const PICKS = [
  ['timeout', '3 s timeout to the cache'],
  ['preload', '3 s timeout and navigation preload'],
  ['cache', 'Cache-first app shell'],
];

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">The ticket page is opened ${n(LOADS)} times: 80% on a good network, 12% on a slow one, 5% on lie-fi and 3% offline. ${fixed
      ? 'The worker asks the network first, and after 3 s it stops waiting and shows the cached ticket.'
      : 'The worker asks the network first and shows the cached ticket only when the request fails. It has no timeout.'}</p>
    ${fixed ? `<fieldset class="dk-border-0 dk-p-0 dk-m-t8"><legend class="dk-p-0 dk-fs-13 dk-fw-600">The worker's strategy for the page</legend>${PICKS.map(([id, label]) => `
      <label class="dk-flex dk-items-center dk-gap-6 dk-mt-4 dk-fs-13 dk-pointer"><input type="radio" name="html-strategy" value="${id}" class="dk-accent dk-flex-none"${id === 'preload' ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">${label}</span></label>`).join('')}</fieldset>` : ''}
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`Load ${n(LOADS)} pages`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-results></div>
    <div class="dk-mt-12 dk-flex dk-wrap dk-items-center dk-gap-8">
      <label class="dk-flex dk-wrap dk-items-center dk-gap-6 dk-fs-13">Follow a load <select class="dk-font-inherit dk-max-w-full" data-net>
        <option value="lie-fi">on lie-fi</option><option value="good">on a good network</option><option value="slow">on a slow network</option><option value="offline">offline, in the tunnel</option>
      </select></label>${btn('Follow the next one', 'data-next')}</div>
    <div class="dk-fs-13 dk-lh-15" data-trace></div>`;
  const out = vp.querySelector('[data-out]');
  const pick = () => (fixed ? vp.querySelector('input[name="html-strategy"]:checked').value : 'network');
  const net = vp.querySelector('[data-net]');
  let ran = false;
  let k = -1;
  const run = () => {
    const id = pick();
    const r = htmlRun(loads(), strategy(id));
    const none = htmlRun(loads(), strategy('none'));
    out.innerHTML = headline(id, r, none);
    vp.querySelector('[data-results]').innerHTML = results(r, none);
    ran = true;
  };
  const follow = () => {
    const vs = loads();
    const t = timeline(vs[k], strategy(pick()));
    vp.querySelector('[data-trace]').innerHTML = trace(k, vs[k], t);
    out.textContent = `Load ${n(k + 1)}, ${NETS[vs[k].net]}: ${t.from === 'error' ? 'an error page' : shown(t.from, vs[k])} after ${n(t.ms)} ms.`;
  };
  vp.querySelector('[data-run]').addEventListener('click', run);
  vp.querySelector('[data-next]').addEventListener('click', () => {
    const vs = loads();
    do k = (k + 1) % vs.length; while (vs[k].net !== net.value);
    follow();
  });
  net.addEventListener('change', () => (k = -1));
  vp.querySelectorAll('input[name="html-strategy"]').forEach((el) => el.addEventListener('change', () => {
    if (k >= 0) follow();
    if (ran) run();
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
