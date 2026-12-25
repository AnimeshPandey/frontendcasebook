import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const THROTTLE = 300;
const W = {
  k1: { ms: 300, html: '<div class="dk-fs-11-5 dk-muted">Revenue</div><div class="dk-fs-18 dk-fw-700">$84.2k</div>' },
  k2: { ms: 1100, html: '<div class="dk-fs-11-5 dk-muted">Orders</div><div class="dk-fs-18 dk-fw-700">1,906</div>' },
  k3: { ms: 650, html: '<div class="dk-fs-11-5 dk-muted">Refunds</div><div class="dk-fs-18 dk-fw-700">1.2%</div>' },
  c1: { ms: 1800, html: '<div class="dk-fs-11-5 dk-muted">Sales by week</div>' },
  c2: { ms: 1400, html: '<div class="dk-fs-11-5 dk-muted">Top products</div>' },
  act: { ms: 2400, html: '<div class="dk-fs-11-5 dk-muted">Recent activity</div><div class="dk-lh-1-7 dk-fs-12">Priya refunded #4821<br>Kai shipped 14 orders<br>Ana updated the Q4 prices<br>Sam added 2 products</div>' },
};
const BARS = (n) => `<div class="dk-flex dk-items-flex-end dk-gap-4 dk-h-84 dk-mt-8" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="dk-flex-1 dk-bg-accent dk-r-2" style="height:${30 + ((i * 37) % 60)}%;"></span>`).join('')}</div>`;
W.c1.html += BARS(8);
W.c2.html += BARS(5);
const GROUPS = { broken: [['k1'], ['k2'], ['k3'], ['c1'], ['c2'], ['act']], fixed: [['k1', 'k2', 'k3'], ['c1', 'c2'], ['act']] };

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';
  const box = (id) => `<div class="dk-border-box dk-p-8-10 dk-border dk-r-8 dk-bg dk-overflow-hidden" data-w="${id}"></div>`;

  vp.innerHTML = `
    <button class="dk-btn" type="button" data-load>Open the dashboard</button>
    <p class="dk-m-t8 dk-fs-12 dk-muted">${fixed ? 'Three boundaries: the numbers, the charts, the activity list. Fallbacks are the size of what replaces them.' : 'One &lt;Suspense&gt; per widget, each with a small spinner.'}</p>
    <div class="dk-mt-8 dk-p-10 dk-border dk-r-10 dk-fs-13 dk-ink" data-dash>
      <div class="dk-fw-700 dk-mb-8">Store overview</div>
      <div class="dk-grid dk-cols-repeat-3-minmax-0-1fr dk-gap-8">${box('k1')}${box('k2')}${box('k3')}</div>
      <div class="dk-grid dk-cols-150 dk-gap-8 dk-mt-8">${box('c1')}${box('c2')}</div>
      <div class="dk-mt-8">${box('act')}</div>
      <p class="dk-m-t8 dk-fs-12 dk-muted">Last updated just now</p>
    </div>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Separate pop-ins</div><div class="dk-fs-18 dk-fw-700" data-pops>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Content pushed around</div><div class="dk-fs-18 dk-fw-700" data-shift>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Numbers readable at</div><div class="dk-fs-18 dk-fw-700" data-first>-</div></div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-status role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  const el = (id) => vp.querySelector(`[data-w="${id}"]`);
  const skH = {};
  if (fixed) Object.keys(W).forEach((id) => { el(id).innerHTML = W[id].html; skH[id] = el(id).clientHeight - 16; });
  const fallback = (id) => (fixed
    ? `<div class="dk-r-4 dk-bg-border dk-opacity-5" aria-hidden="true" style="height:${skH[id]}px;"></div>`
    : '<div class="dk-fs-12 dk-muted">Loading…</div>');

  const load = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    const t0 = performance.now();
    let lastReveal = -Infinity;
    let pops = 0;
    let shift = 0;
    let firstAt = null;
    const ready = new Set();
    const shown = new Set();
    const queue = new Set();
    Object.keys(W).forEach((id) => { el(id).innerHTML = fallback(id); });
    $('[data-pops]').textContent = '0';
    $('[data-shift]').textContent = '0 px';
    $('[data-first]').textContent = '…';
    $('[data-status]').textContent = 'Loading…';
    const footer = $('[data-dash] > p');

    const reveal = () => {
      const batch = [...queue];
      queue.clear();
      if (!batch.length) return;
      const watch = [...Object.keys(W).filter((id) => shown.has(id)).map(el), footer];
      const before = watch.map((n) => n.getBoundingClientRect().top);
      batch.forEach((id) => { el(id).innerHTML = W[id].html; shown.add(id); });
      shift += watch.reduce((s, n, i) => s + Math.abs(n.getBoundingClientRect().top - before[i]), 0);
      pops++;
      lastReveal = performance.now();
      if (firstAt === null && ['k1', 'k2', 'k3'].every((k) => shown.has(k))) {
        firstAt = lastReveal - t0;
        $('[data-first]').textContent = `${(firstAt / 1000).toFixed(1)} s`;
      }
      $('[data-pops]').textContent = pops;
      $('[data-pops]').style.color = pops > 3 ? BAD : OK; $('[data-pops]').dataset.mark = pops > 3 ? 'bad' : 'ok';
      $('[data-shift]').textContent = `${Math.round(shift)} px`;
      $('[data-shift]').style.color = shift > 2 ? BAD : OK; $('[data-shift]').dataset.mark = shift > 2 ? 'bad' : 'ok';
      if (shown.size === Object.keys(W).length) $('[data-status]').textContent = `Everything visible after ${((lastReveal - t0) / 1000).toFixed(1)} s.`;
    };

    const boundaryReady = (group) => {
      group.forEach((id) => queue.add(id));
      const wait = lastReveal + THROTTLE - performance.now();
      if (wait > 0) later(reveal, wait); else reveal();
    };

    GROUPS[mode].forEach((group) => {
      group.forEach((id) => later(() => {
        ready.add(id);
        if (group.every((g) => ready.has(g))) boundaryReady(group);
      }, W[id].ms));
    });
  };

  $('[data-load]').addEventListener('click', load, { signal: ac.signal });
  Object.keys(W).forEach((id) => { el(id).innerHTML = fallback(id); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
