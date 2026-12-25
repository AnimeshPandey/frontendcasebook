import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-run>Load the page</button>
    </div>
    <div class="dk-grid dk-gap-5 dk-mt-10 dk-fs-12 dk-ink" data-rows></div>
    <div class="dk-flex dk-between dk-mt-4 dk-margin-inline-start-128 dk-fs-11-5 dk-muted" data-axis></div>
    <p class="dk-m-t10 dk-fs-13 dk-ink" data-out role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  $('[data-run]').addEventListener('click', () => {
    const rows = plan(mode);
    $('[data-rows]').innerHTML = rows.map((r) => `<div class="dk-grid dk-cols-120-1fr dk-gap-8 dk-items-center">
        <span style="${r.hero ? 'font-weight:700;' : ''}">${r.name}</span>
        <span class="dk-relative dk-h-12 dk-bg-color-mix-in-srgb-border-50pct-transparent dk-r-3">
          <span class="dk-absolute dk-top-0 dk-bottom-0 dk-w-0 dk-r-3" data-bar style="left:${(r.start / SPAN) * 100}%;background:${r.hero ? (r.end > 1.5 ? BAD : OK) : 'var(--casebook-ink-muted)'};${PRM ? '':'transition:width .6s ease-out;'};" data-w="${((r.end - r.start) / SPAN) * 100}"></span>
        </span>
      </div>`).join('');
    $('[data-axis]').innerHTML = ['0 s', '1 s', '2 s', '3 s'].map((l) => `<span>${l}</span>`).join('');
    requestAnimationFrame(() => vp.querySelectorAll('[data-bar]').forEach((b) => { b.style.width = `${b.dataset.w}%`; }));
    const hero = rows.find((r) => r.hero);
    const last = Math.max(...rows.map((r) => r.end));
    $('[data-out]').innerHTML = `LCP: the hero image finished at <strong class="${hero.end > 1.5 ? 'dk-bad' : 'dk-ok'}">${hero.end.toFixed(2)} s</strong>. All six chunks were ready by ${last.toFixed(2)} s${mode === 'fixed' ? ', fetched after the page had loaded' : ''}.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
