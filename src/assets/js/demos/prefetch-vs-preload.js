import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const KBPS = 1638.4 / 8;
const RTT = 0.15;
const SPAN = 3.2;

// Processor sharing: active downloads split the link equally.
function simulate(items) {
  const left = items.map((it) => it.kb);
  const end = items.map(() => null);
  let t = 0;
  for (;;) {
    const open = items.map((_, i) => i).filter((i) => end[i] === null);
    if (!open.length) break;
    const active = open.filter((i) => items[i].start <= t + 1e-9);
    const waiting = open.filter((i) => items[i].start > t + 1e-9);
    if (!active.length) { t = Math.min(...waiting.map((i) => items[i].start)); continue; }
    const share = KBPS / active.length;
    const dt = Math.min(...active.map((i) => left[i] / share), ...waiting.map((i) => items[i].start - t));
    active.forEach((i) => { left[i] -= share * dt; if (left[i] <= 1e-6) end[i] = t + dt; });
    t += dt;
  }
  return items.map((it, i) => ({ ...it, end: end[i] + RTT }));
}

function plan(mode) {
  const hero = { name: 'Hero image (LCP)', kb: 120, start: 0, hero: true };
  const chunks = Array.from({ length: 6 }, (_, i) => ({ name: `Next-page chunk ${i + 1}`, kb: 60, start: 0 }));
  if (mode === 'broken') return simulate([hero, ...chunks]);
  const [h] = simulate([hero]);
  return [h, ...simulate(chunks.map((c) => ({ ...c, start: h.end })))];
}

function setup(vp, mode) {
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Load the page</button>
    </div>
    <div data-rows style="display:grid;gap:5px;margin-top:10px;font-size:12px;color:var(--casebook-ink);"></div>
    <div data-axis style="display:flex;justify-content:space-between;margin-top:4px;margin-inline-start:128px;font-size:11.5px;color:var(--casebook-ink-muted);"></div>
    <p data-out role="status" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);"></p>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const rows = plan(mode);
    $('[data-rows]').innerHTML = rows.map((r) => `<div style="display:grid;grid-template-columns:120px 1fr;gap:8px;align-items:center;">
        <span style="${r.hero ? 'font-weight:700;' : ''}">${r.name}</span>
        <span style="position:relative;height:12px;background:color-mix(in srgb,var(--casebook-border) 50%,transparent);border-radius:3px;">
          <span data-bar style="position:absolute;top:0;bottom:0;left:${(r.start / SPAN) * 100}%;width:0;background:${r.hero ? (r.end > 1.5 ? BAD : OK) : 'var(--casebook-ink-muted)'};border-radius:3px;${PRM ? '' : 'transition:width .6s ease-out;'}" data-w="${((r.end - r.start) / SPAN) * 100}"></span>
        </span>
      </div>`).join('');
    $('[data-axis]').innerHTML = ['0 s', '1 s', '2 s', '3 s'].map((l) => `<span>${l}</span>`).join('');
    requestAnimationFrame(() => vp.querySelectorAll('[data-bar]').forEach((b) => { b.style.width = `${b.dataset.w}%`; }));
    const hero = rows.find((r) => r.hero);
    const last = Math.max(...rows.map((r) => r.end));
    $('[data-out]').innerHTML = `LCP: the hero image finished at <strong style="color:${hero.end > 1.5 ? BAD : OK};">${hero.end.toFixed(2)} s</strong>. All six chunks were ready by ${last.toFixed(2)} s${mode === 'fixed' ? ', fetched after the page had loaded' : ''}.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
