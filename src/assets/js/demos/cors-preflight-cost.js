import { wireToggleDemo, PRM } from './_demo-utils.js';

const RTT = 150;
const OPTIONS_MS = 5;
const GET_MS = 60;
const MAX_AGE_DEFAULT = 5;
const MAX_AGE_FIXED = 7200;
const PATHS = ['/me', '/projects', '/alerts', '/usage', '/billing', '/team'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const maxAge = fixed ? MAX_AGE_FIXED : MAX_AGE_DEFAULT;
  const cache = new Map();
  let clock = 0;
  let total = 0;

  vp.innerHTML = `
    <div class="dk-mono dk-fs-12 dk-muted dk-lh-16 dk-mb-10">
      <div>Page: https://app.example.com → API: https://api.example.com</div>
      <div>Request: GET /projects${fixed ? '' : '?_=&lt;timestamp&gt;'} · Authorization: Bearer …${fixed ? '' : ' · Content-Type: application/json'}</div>
      <div>Preflight response: ${fixed ? `Access-Control-Max-Age: ${MAX_AGE_FIXED}` : `no Access-Control-Max-Age (browser default ${MAX_AGE_DEFAULT} s)`}</div>
    </div>
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-load>Load dashboard</button>
      <button class="dk-btn" type="button" data-again>Load again 30 s later</button>
      <button class="dk-btn" type="button" data-reset>Reset</button>
    </div>
    <div class="dk-mt-12" data-fall></div>
    <div class="dk-flex dk-wrap dk-gap-4-16 dk-mt-8 dk-fs-12 dk-muted">
      <span><span class="dk-inline-block dk-w-10 dk-h-10 dk-r-2 dk-bg-broken" aria-hidden="true"></span> OPTIONS preflight</span>
      <span><span class="dk-inline-block dk-w-10 dk-h-10 dk-r-2 dk-bg-fixed" aria-hidden="true"></span> GET</span>
      <span>Round trip ${RTT} ms, server ${GET_MS} ms</span>
    </div>
    <p class="dk-m-t10 dk-fs-13 dk-ink" data-summary role="status">Press "Load dashboard".</p>`;

  const fall = vp.querySelector('[data-fall]');
  const summary = vp.querySelector('[data-summary]');

  const load = (label) => {
    const rows = PATHS.map((path) => {
      const url = fixed ? path : `${path}?_=${Math.round(clock * 1000)}`;
      const hit = (cache.get(url) ?? -1) > clock;
      const pre = hit ? 0 : RTT + OPTIONS_MS;
      if (!hit) cache.set(url, clock + maxAge);
      return { url, pre, req: RTT + GET_MS };
    });
    const ready = Math.max(...rows.map((r) => r.pre + r.req));
    const preflights = rows.filter((r) => r.pre).length;
    total += preflights;
    clock += ready / 1000;
    const scale = Math.max(ready, 2 * RTT + OPTIONS_MS + GET_MS);
    fall.innerHTML = `<p class="dk-m-b6 dk-fs-12-5 dk-fw-600 dk-ink">${label}</p>` + rows.map((r) => `
      <div class="dk-grid dk-cols-minmax-0-150-1fr dk-gap-4-10 dk-items-center dk-mb-4">
        <span class="dk-mono dk-fs-12 dk-overflow-hidden dk-text-overflow-ellipsis dk-nowrap dk-ink" title="${r.url}">${r.url}</span>
        <span class="dk-flex dk-h-16 dk-r-3 dk-overflow-hidden dk-bg-border">
          ${r.pre ? `<span class="dk-w-0 dk-flex-none dk-bg-broken" data-bar data-w="${(r.pre / scale) * 100}"></span>` : ''}
          <span class="dk-w-0 dk-flex-none dk-bg-fixed" data-bar data-w="${(r.req / scale) * 100}"></span>
        </span>
      </div>`).join('');
    const bars = fall.querySelectorAll('[data-bar]');
    const grow = () => bars.forEach((b) => { b.style.width = `${b.dataset.w}%`; });
    if (PRM) grow();
    else { bars.forEach((b) => { b.style.transition = 'width .4s ease-out'; }); requestAnimationFrame(() => requestAnimationFrame(grow)); }
    summary.innerHTML = `This load: <strong>${rows.length + preflights} requests</strong>, <strong class="${preflights ? 'dk-bad' : 'dk-ok'}">${preflights} preflights</strong>. Dashboard ready after <strong>${ready} ms</strong>. Preflights so far: ${total}.`
      + (fixed && preflights ? ' Max-Age only helps the next request to the same URL, so the first load still pays.' : '')
      + (!fixed ? ' The timestamp makes every URL new, so nothing can be reused.' : '');
  };

  vp.querySelector('[data-load]').addEventListener('click', () => load('Load'), { signal: ac.signal });
  vp.querySelector('[data-again]').addEventListener('click', () => { clock += 30; load('Load again, 30 s later'); }, { signal: ac.signal });
  vp.querySelector('[data-reset]').addEventListener('click', () => setup(vp, mode), { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
