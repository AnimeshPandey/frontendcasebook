import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const WARN = 'var(--casebook-warn)';
const mark = (c) => ({ [OK]: ' data-mark="ok"', [WARN]: ' data-mark="warn"', [BAD]: ' data-mark="bad"' })[c] || '';
const TD = 'padding:4px 6px;border-top:1px solid var(--casebook-border);text-align:end;';
const TEMPLATES = [['home', 0.35], ['product', 0.35], ['search', 0.18], ['checkout', 0.12]];
const BASE = { home: 1500, product: 1800, search: 1400, checkout: 1700 };
const DEPLOY = 14;

function views() {
  let s = 11;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out = [];
  for (let i = 0; i < 4000; i++) {
    const hour = Math.floor(rnd() * 16);
    let r = rnd();
    const tpl = TEMPLATES.find(([, w]) => (r -= w) < 0)?.[0] ?? 'home';
    const mobile = rnd() < 0.62;
    let lcp = BASE[tpl] * (mobile ? 1.35 : 0.8) * (0.55 + rnd() * 0.9);
    if (tpl === 'checkout' && mobile && hour >= DEPLOY) lcp += 2600 + rnd() * 900;
    out.push({ hour, tpl, mobile, lcp });
  }
  return out;
}

const p75 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length * 0.75)] ?? 0; };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const color = (ms) => (ms > 4000 ? BAD : ms > 2500 ? WARN : OK);

function spark(values) {
  const max = Math.max(...values) * 1.1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 280},${60 - (v / max) * 56}`).join(' ');
  return `<svg class="dk-block" viewBox="0 0 280 62" width="100%" height="62" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--casebook-ink)" stroke-width="2"/></svg>`;
}

function setup(vp, mode) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">It's 15:30. Support says checkout is slow on phones. Deploy #482 went out at 14:00.</p>
    <button class="dk-btn dk-mt-8" type="button" data-open>Open the RUM dashboard</button>
    <div class="dk-mt-8 dk-overflow-x-auto" data-dash></div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-open]').addEventListener('click', () => {
    const data = views();
    const recent = data.filter((v) => v.hour >= DEPLOY);
    const before = data.filter((v) => v.hour < DEPLOY);
    if (mode === 'broken') {
      const hourly = Array.from({ length: 16 }, (_, h) => mean(data.filter((v) => v.hour === h).map((v) => v.lcp)));
      $('[data-dash]').innerHTML = `<div class="dk-border dk-r-8 dk-p-8-10"><div class="dk-fs-12 dk-opacity-8">Average LCP, all pages, all devices, today</div><div class="dk-fs-26 dk-fw-700 dk-ok">${sec(mean(data.map((v) => v.lcp)))}</div>${spark(hourly)}</div>`;
      $('[data-out]').innerHTML = `The average went from ${sec(mean(before.map((v) => v.lcp)))} before the deploy to ${sec(mean(recent.map((v) => v.lcp)))} after. <strong class="dk-bad">Nothing here points at checkout</strong>, so the team closed the tab and started reading logs.`;
      return;
    }
    const rows = [];
    for (const [tpl] of TEMPLATES) for (const mobile of [true, false]) {
      const now = p75(recent.filter((v) => v.tpl === tpl && v.mobile === mobile).map((v) => v.lcp));
      const was = p75(before.filter((v) => v.tpl === tpl && v.mobile === mobile).map((v) => v.lcp));
      rows.push({ tpl, mobile, now, was });
    }
    rows.sort((a, b) => b.now - b.was - (a.now - a.was));
    const top = rows[0];
    $('[data-dash]').innerHTML = `<table class="dk-collapse dk-w-full dk-fs-12-5">
      <caption class="dk-text-start dk-fs-12 dk-opacity-8 dk-p-b-4">p75 LCP by page and device, since deploy #482 vs. before</caption>
      <thead><tr><th class="dk-text-start dk-p-4-6" scope="col">Page, device</th><th class="dk-text-end dk-p-4-6" scope="col">Before</th><th class="dk-text-end dk-p-4-6" scope="col">Since 14:00</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td style="${TD}text-align:start;">${r.tpl}, ${r.mobile ? 'mobile' : 'desktop'}</td><td class="dk-p-4-6 dk-border-t dk-text-end">${sec(r.was)}</td><td class="dk-p-4-6 dk-border-t dk-text-end" style="color:${color(r.now)};font-weight:${r === top ? 700 : 400};"${mark(color(r.now))}>${sec(r.now)}</td></tr>`).join('')}</tbody></table>`;
    $('[data-out]').innerHTML = `<strong class="dk-bad">Checkout on mobile: p75 LCP ${sec(top.now)} since the deploy, up from ${sec(top.was)}.</strong> Sorted by change, it's the first row, and 2.5 s and 4 s are the good and poor lines.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
