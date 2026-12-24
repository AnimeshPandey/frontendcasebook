import { wireToggleDemo } from './_demo-utils.js';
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

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-10 dk-items-center dk-mb-8">
      <button class="dk-btn" type="button" data-load>Load the page</button>
      <span class="dk-fs-13 dk-ink" data-moved></span>
      <span class="dk-mono dk-fs-12 dk-muted" data-score></span>
    </div>
    <div class="dk-h-620 dk-overflow-auto dk-border dk-r-10 dk-bg-surface dk-ink" data-scroller>
      <article class="dk-max-w-300 dk-m-0-auto dk-p-12-14 dk-font-system-13" data-page></article>
    </div>`;

  const page = vp.querySelector('[data-page]');
  const moved = vp.querySelector('[data-moved]');
  const score = vp.querySelector('[data-score]');
  let total = 0;
  let cls = 0;
  let lastTop = 0;
  let cta = null;

  const readout = () => {
    moved.innerHTML = `"Book this trip" moved <strong class="${total ? 'dk-bad' : 'dk-ok'}">${Math.round(total)} px</strong>`;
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
      <h3 class="dk-m-b8 dk-fs-17">A weekend in Lisbon</h3>
      ${fixed
        ? `<img class="dk-block dk-w-full dk-bg-surface-2 dk-r-6 dk-h-auto dk-aspect-ratio-auto-3-2" data-hero alt="" width="1200" height="800">`
        : `<img class="dk-block dk-w-full dk-bg-surface-2 dk-r-6 dk-h-auto" data-hero alt="">`}
      <p class="dk-m-y8">Start at Graça, then ride the tram through Alfama.</p>
      <div class="dk-block dk-w-full dk-bg-surface-2 dk-r-6 dk-relative dk-overflow-hidden" data-video style="${fixed ? 'aspect-ratio:16 / 9;' : 'height:0;'};"></div>
      <div class="dk-mt-8 dk-grid dk-cols-repeat-3-1fr dk-gap-6 dk-items-start">
        ${THUMBS.map((_, i) => fixed
          ? `<img class="dk-block dk-w-full dk-bg-surface-2 dk-r-6 dk-aspect-ratio-1 dk-object-fit-cover" data-thumb="${i}" alt="">`
          : `<img class="dk-block dk-w-full dk-bg-surface-2 dk-r-6 dk-h-auto" data-thumb="${i}" alt="">`).join('')}
      </div>
      <p class="dk-m-t12"><a href="#" data-cta style="display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;box-sizing:border-box;border-radius:8px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-weight:600;text-decoration:none;">Book this trip</a></p>
      <p class="dk-m-t10 dk-muted">Three nights from €340, flights not included.</p>`;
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
      v.innerHTML = '<div class="dk-absolute dk-inset-0 dk-grid dk-place-center dk-bg-screen dk-c-screen-ink dk-fs-13">▶ Video: the tram ride</div>';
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
