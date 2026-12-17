import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
  return `<svg viewBox="0 0 280 62" width="100%" height="62" aria-hidden="true" style="display:block;"><polyline points="${pts}" fill="none" stroke="var(--casebook-ink)" stroke-width="2"/></svg>`;
}

function setup(vp, mode) {
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">It's 15:30. Support says checkout is slow on phones. Deploy #482 went out at 14:00.</p>
    <button type="button" data-open style="${BTN}font-weight:600;margin-top:8px;">Open the RUM dashboard</button>
    <div data-dash style="margin-top:8px;overflow-x:auto;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);

  $('[data-open]').addEventListener('click', () => {
    const data = views();
    const recent = data.filter((v) => v.hour >= DEPLOY);
    const before = data.filter((v) => v.hour < DEPLOY);
    if (mode === 'broken') {
      const hourly = Array.from({ length: 16 }, (_, h) => mean(data.filter((v) => v.hour === h).map((v) => v.lcp)));
      $('[data-dash]').innerHTML = `<div style="border:1px solid var(--casebook-border);border-radius:8px;padding:8px 10px;"><div style="font-size:12px;opacity:.8;">Average LCP, all pages, all devices, today</div><div style="font-size:26px;font-weight:700;color:${OK};">${sec(mean(data.map((v) => v.lcp)))}</div>${spark(hourly)}</div>`;
      $('[data-out]').innerHTML = `The average went from ${sec(mean(before.map((v) => v.lcp)))} before the deploy to ${sec(mean(recent.map((v) => v.lcp)))} after. <strong style="color:${BAD};">Nothing here points at checkout</strong>, so the team closed the tab and started reading logs.`;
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
    $('[data-dash]').innerHTML = `<table style="border-collapse:collapse;width:100%;font-size:12.5px;">
      <caption style="text-align:start;font-size:12px;opacity:.8;padding-bottom:4px;">p75 LCP by page and device, since deploy #482 vs. before</caption>
      <thead><tr><th scope="col" style="text-align:start;padding:4px 6px;">Page, device</th><th scope="col" style="text-align:end;padding:4px 6px;">Before</th><th scope="col" style="text-align:end;padding:4px 6px;">Since 14:00</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td style="${TD}text-align:start;">${r.tpl}, ${r.mobile ? 'mobile' : 'desktop'}</td><td style="${TD}">${sec(r.was)}</td><td style="${TD}color:${color(r.now)};font-weight:${r === top ? 700 : 400};">${sec(r.now)}</td></tr>`).join('')}</tbody></table>`;
    $('[data-out]').innerHTML = `<strong style="color:${BAD};">Checkout on mobile: p75 LCP ${sec(top.now)} since the deploy, up from ${sec(top.was)}.</strong> Sorted by change, it's the first row, and 2.5 s and 4 s are the good and poor lines.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
