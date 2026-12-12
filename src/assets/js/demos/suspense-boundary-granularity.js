import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const THROTTLE = 300;
const W = {
  k1: { ms: 300, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Revenue</div><div style="font-size:18px;font-weight:700;">$84.2k</div>' },
  k2: { ms: 1100, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Orders</div><div style="font-size:18px;font-weight:700;">1,906</div>' },
  k3: { ms: 650, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Refunds</div><div style="font-size:18px;font-weight:700;">1.2%</div>' },
  c1: { ms: 1800, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Sales by week</div>' },
  c2: { ms: 1400, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Top products</div>' },
  act: { ms: 2400, html: '<div style="font-size:11.5px;color:var(--casebook-ink-muted);">Recent activity</div><div style="line-height:1.7;font-size:12px;">Priya refunded #4821<br>Kai shipped 14 orders<br>Ana updated the Q4 prices<br>Sam added 2 products</div>' },
};
const BARS = (n) => `<div aria-hidden="true" style="display:flex;align-items:flex-end;gap:4px;height:84px;margin-top:8px;">${Array.from({ length: n }, (_, i) => `<span style="flex:1;height:${30 + ((i * 37) % 60)}%;background:#B8562F;border-radius:2px;"></span>`).join('')}</div>`;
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
  const box = (id) => `<div data-w="${id}" style="box-sizing:border-box;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);overflow:hidden;"></div>`;

  vp.innerHTML = `
    <button type="button" data-load style="${BTN}font-weight:600;">Open the dashboard</button>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">${fixed ? 'Three boundaries: the numbers, the charts, the activity list. Fallbacks are the size of what replaces them.' : 'One &lt;Suspense&gt; per widget, each with a small spinner.'}</p>
    <div data-dash style="margin-top:8px;padding:10px;border:1px solid var(--casebook-border);border-radius:10px;font-size:13px;color:var(--casebook-ink);">
      <div style="font-weight:700;margin-bottom:8px;">Store overview</div>
      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;">${box('k1')}${box('k2')}${box('k3')}</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:8px;">${box('c1')}${box('c2')}</div>
      <div style="margin-top:8px;">${box('act')}</div>
      <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Last updated just now</p>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Separate pop-ins</div><div data-pops style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Content pushed around</div><div data-shift style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Numbers readable at</div><div data-first style="font-size:18px;font-weight:700;">-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const el = (id) => vp.querySelector(`[data-w="${id}"]`);
  const skH = {};
  if (fixed) Object.keys(W).forEach((id) => { el(id).innerHTML = W[id].html; skH[id] = el(id).clientHeight - 16; });
  const fallback = (id) => (fixed
    ? `<div aria-hidden="true" style="height:${skH[id]}px;border-radius:4px;background:var(--casebook-border);opacity:.5;"></div>`
    : '<div style="font-size:12px;color:var(--casebook-ink-muted);">Loading…</div>');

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
      $('[data-pops]').style.color = pops > 3 ? BAD : OK;
      $('[data-shift]').textContent = `${Math.round(shift)} px`;
      $('[data-shift]').style.color = shift > 2 ? BAD : OK;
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
