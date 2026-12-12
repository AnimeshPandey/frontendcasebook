import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CELL = 'border:1px solid var(--casebook-border);border-radius:8px;padding:6px 8px;';
const PANELS = [
  { id: 'title', at: 200, h: 26, html: '<strong>Q3 revenue: £1.24m, up 8%</strong>' },
  { id: 'kpis', at: 900, h: 64, html: `<div style="display:flex;gap:6px;">${[['New', '312'], ['Churn', '2.1%'], ['ARPU', '£41']].map(([k, v]) => `<div style="flex:1;${CELL}"><div style="font-size:11px;">${k}</div><strong>${v}</strong></div>`).join('')}</div>` },
  { id: 'chart', at: 2200, h: 110, html: `<svg viewBox="0 0 300 100" width="100%" height="100" role="img" aria-label="Revenue by month, rising"><g fill="var(--casebook-accent)">${[50, 62, 58, 71, 76, 84].map((v, i) => `<rect x="${10 + i * 48}" y="${100 - v}" width="34" height="${v}" rx="3"/>`).join('')}</g></svg>` },
  { id: 'table', at: 1500, h: 84, html: `<table style="width:100%;font-size:12px;border-collapse:collapse;">${[['July', '£392k'], ['August', '£411k'], ['September', '£437k']].map(([m, v]) => `<tr><td style="padding:3px 0;">${m}</td><td style="text-align:end;">${v}</td></tr>`).join('')}</table>` },
  { id: 'actions', at: 500, h: 44, html: `<div style="display:flex;gap:6px;"><button type="button" tabindex="-1" style="${BTN}">Approve forecast</button><button type="button" tabindex="-1" style="${BTN}">Edit</button></div>` },
];
const SEEN_AT = 1000;
const TAP_AT = 1800;
const END = 2600;

function setup(vp, mode) {
  vp._run = Symbol();
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">An agent answers "How did Q3 go?" by streaming UI panels. At 1.0 s you see the Approve button and reach for it; your tap lands 0.8 s later.</p>
    <button type="button" data-play style="${BTN}font-weight:600;margin-top:8px;">Stream the answer</button>
    <div data-surface style="position:relative;margin-top:8px;display:grid;gap:8px;min-height:60px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const surface = $('[data-surface]');

  $('[data-play]').addEventListener('click', () => {
    const run = (vp._run = Symbol());
    surface.replaceChildren();
    const slots = {};
    for (const p of PANELS) {
      const el = document.createElement('div');
      el.dataset.panel = p.id;
      if (fixed) {
        el.style.cssText = `min-height:${p.h}px;border-radius:8px;background:var(--casebook-border);opacity:.45;`;
        surface.append(el);
      }
      slots[p.id] = el;
    }
    const t0 = performance.now();
    let seenY = null;
    let lastY = null;
    let moves = 0;
    let moved = 0;
    let tapped = '';
    const frame = () => {
      if (vp._run !== run) return;
      const t = performance.now() - t0;
      for (const p of PANELS) {
        const el = slots[p.id];
        if (t < p.at || el.dataset.ready) continue;
        el.dataset.ready = '1';
        el.innerHTML = p.html;
        el.style.cssText = `min-height:${p.h}px;`;
        if (!fixed) surface.append(...PANELS.map((x) => slots[x.id]).filter((x) => x.dataset.ready));
      }
      const btn = slots.actions.dataset.ready && slots.actions.isConnected ? slots.actions.offsetTop : null;
      if (btn !== null && lastY !== null && btn !== lastY) { moves += 1; moved += Math.abs(btn - lastY); }
      lastY = btn;
      if (seenY === null && t >= SEEN_AT && btn !== null) seenY = btn + 20;
      if (!tapped && t >= TAP_AT) {
        const hit = [...surface.children].find((c) => c.offsetTop <= seenY && seenY < c.offsetTop + c.offsetHeight);
        tapped = hit?.dataset.panel ?? 'nothing';
        const dot = document.createElement('span');
        dot.setAttribute('aria-hidden', 'true');
        dot.style.cssText = `position:absolute;left:40px;top:${seenY - 9}px;width:18px;height:18px;border-radius:50%;background:${tapped === 'actions' ? OK : BAD};opacity:.8;${PRM ? '' : 'transition:transform .4s;transform:scale(1.6);'}`;
        surface.append(dot);
      }
      if (t < END) { requestAnimationFrame(frame); return; }
      $('[data-out]').innerHTML = tapped === 'actions'
        ? `<strong style="color:${OK};">Your tap hit "Approve forecast".</strong> Every panel had a reserved slot from the start, so ${moved ? `the button moved only ${moved} px` : 'the button never moved'}.`
        : `<strong style="color:${BAD};">Your tap hit the ${tapped} panel.</strong> The Approve button jumped ${moves} times, ${moved} px in all, as panels above it arrived.`;
    };
    requestAnimationFrame(frame);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
