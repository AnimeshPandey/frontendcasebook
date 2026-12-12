import { wireToggleDemo } from './_demo-utils.js';

const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const THUMBS = [[800, 800, '#7d9a8b'], [600, 800, '#b8875f'], [1280, 720, '#6f86a6']];
const LS = typeof PerformanceObserver !== 'undefined' && PerformanceObserver.supportedEntryTypes?.includes('layout-shift');

let teardown = null;

const svg = (w, h, color, label) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}"/><stop offset="1" stop-color="#26231f"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><text x="50%" y="50%" fill="#fff" font-family="sans-serif" font-size="${Math.round(w / 14)}" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`)}`;

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  const ac = new AbortController();
  let obs = null;
  teardown = () => { ac.abort(); obs?.disconnect(); timers.forEach(clearTimeout); timers.clear(); };
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const fixed = mode === 'fixed';
  const shell = 'display:block;width:100%;background:#e8e4dc;border-radius:6px;';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px;">
      <button type="button" data-load style="${BTN}">Load the page</button>
      <span data-moved style="font-size:13px;color:var(--casebook-ink);"></span>
      <span data-score style="${MONO}color:var(--casebook-ink-muted);"></span>
    </div>
    <div data-scroller style="height:620px;overflow:auto;border:1px solid var(--casebook-border);border-radius:10px;background:#fff;color:#1f1d1a;">
      <article data-page style="max-width:300px;margin:0 auto;padding:12px 14px;font:13px/1.45 system-ui,sans-serif;"></article>
    </div>`;

  const page = vp.querySelector('[data-page]');
  const moved = vp.querySelector('[data-moved]');
  const score = vp.querySelector('[data-score]');
  let total = 0;
  let cls = 0;
  let lastTop = 0;
  let cta = null;

  const readout = () => {
    moved.innerHTML = `"Book this trip" moved <strong style="color:${total ? BAD : OK};">${Math.round(total)} px</strong>`;
    score.textContent = LS ? `layout shift ${cls.toFixed(3)}` : 'layout shift not reported by this browser';
  };

  const track = () => requestAnimationFrame(() => {
    if (!cta) return;
    const top = cta.offsetTop;
    total += Math.abs(top - lastTop);
    lastTop = top;
    readout();
  });

  const render = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    page.innerHTML = `
      <h3 style="margin:0 0 8px;font-size:17px;">A weekend in Lisbon</h3>
      ${fixed
        ? `<img data-hero alt="" width="1200" height="800" style="${shell}height:auto;aspect-ratio:auto 3 / 2;">`
        : `<img data-hero alt="" style="${shell}height:auto;">`}
      <p style="margin:8px 0;">Start at Graça, then ride the tram through Alfama.</p>
      <div data-video style="${shell}position:relative;overflow:hidden;${fixed ? 'aspect-ratio:16 / 9;' : 'height:0;'}"></div>
      <div style="margin-top:8px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;align-items:start;">
        ${THUMBS.map((_, i) => fixed
          ? `<img data-thumb="${i}" alt="" style="${shell}aspect-ratio:1;object-fit:cover;">`
          : `<img data-thumb="${i}" alt="" style="${shell}height:auto;">`).join('')}
      </div>
      <p style="margin:12px 0 0;"><a href="#" data-cta style="display:inline-block;padding:8px 14px;border-radius:8px;background:#B8562F;color:#fff;font-weight:600;text-decoration:none;">Book this trip</a></p>
      <p style="margin:10px 0 0;color:#666;">Three nights from €340, flights not included.</p>`;
    cta = page.querySelector('[data-cta]');
    cta.addEventListener('click', (e) => e.preventDefault());
    total = 0;
    cls = 0;
    lastTop = cta.offsetTop;
    readout();

    later(150, () => {
      const hero = page.querySelector('[data-hero]');
      hero.alt = 'Yellow tram on a steep street';
      hero.src = svg(1200, 800, '#c9a227', 'Tram 28');
      hero.addEventListener('load', track, { once: true });
    });
    later(300, () => {
      const v = page.querySelector('[data-video]');
      if (!fixed) v.style.height = `${(v.clientWidth * 9) / 16}px`;
      v.innerHTML = '<div style="position:absolute;inset:0;display:grid;place-items:center;background:#26231f;color:#fff;font-size:13px;">▶ Video: the tram ride</div>';
      track();
    });
    later(450, () => {
      page.querySelectorAll('[data-thumb]').forEach((img) => {
        const [w, h, c] = THUMBS[Number(img.dataset.thumb)];
        img.alt = `Photo ${Number(img.dataset.thumb) + 1}`;
        img.addEventListener('load', track, { once: true });
        img.src = svg(w, h, c, `${w}×${h}`);
      });
    });
  };

  if (LS) {
    obs = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (e.sources?.some((s) => s.node && vp.contains(s.node))) cls += e.value;
      }
      readout();
    });
    obs.observe({ type: 'layout-shift' });
  }

  vp.querySelector('[data-load]').addEventListener('click', render, { signal: ac.signal });
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
