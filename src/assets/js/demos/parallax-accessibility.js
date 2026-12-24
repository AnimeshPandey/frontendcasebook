import { wireToggleDemo, PRM } from './_demo-utils.js';
const LAYERS = [
  ['sky', 0.9, 'linear-gradient(#9fc5e8,#cfe2f3)', 0],
  ['hills', 0.5, '#7a9e7e', 70],
  ['trees', 0.15, '#3d6b47', 120],
];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div class="dk-flex dk-gap-12 dk-wrap dk-fs-13">
      <label class="dk-flex dk-gap-6 dk-items-center" style="min-height:44px;"><input type="checkbox" data-reduce> My OS asks for reduced motion</label>
      ${fixed ? '<label class="dk-flex dk-gap-6 dk-items-center" style="min-height:44px;"><input type="checkbox" data-pause> Pause motion on this site</label>' : ''}
    </div>
    <div class="dk-mt-6 dk-h-240 dk-overflow-auto dk-border dk-r-8" data-scroll tabindex="0" aria-label="Travel page, scrollable">
      <div class="dk-relative dk-h-200 dk-overflow-hidden">
        ${LAYERS.map(([n, , bg, top]) => `<div class="dk-absolute dk-left-10pct dk-right-10pct" data-layer="${n}" aria-hidden="true" style="top:${top}px;height:${n === 'sky' ? 260 : 220}px;background:${bg};${n === 'sky' ? '':'border-radius:50% 50% 0 0;'};"></div>`).join('')}
        <h3 class="dk-absolute dk-left-12 dk-bottom-12 dk-m-0 dk-fs-18 dk-c-white dk-text-shadow-0-1-3-black">Walks in the Dales</h3>
      </div>
      <div class="dk-p-10 dk-fs-13 dk-lh-16">${'Routes, maps and where to stay. '.repeat(30)}</div>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroll]');
  const out = $('[data-out]');
  let maxShift = 0;

  const report = () => {
    const reduce = $('[data-reduce]').checked;
    const paused = $('[data-pause]')?.checked;
    const moving = !(fixed && (reduce || paused));
    out.innerHTML = moving
      ? `Largest gap between layers so far: <strong class="${maxShift > 40 ? 'dk-bad' : 'dk-ok'}">${Math.round(maxShift)} px</strong>.${reduce && !fixed ? ` <strong class="dk-bad">The page ignores the reduced motion setting.</strong>` : ''}${PRM ? ' Your device asks for reduced motion, so this demo only reports the numbers and keeps the layers still.' : ''}`
      : `<strong class="dk-ok">The layers stay still</strong> because ${reduce ? 'the OS asks for reduced motion' : 'motion is paused on this site'}. The page scrolls normally.`;
  };

  const frame = () => {
    const y = scroller.scrollTop;
    const reduce = $('[data-reduce]').checked;
    const paused = $('[data-pause]')?.checked;
    const still = fixed && (reduce || paused);
    const speeds = LAYERS.map(([, s]) => (fixed ? Math.min(s, 0.2) * 0.5 : s));
    const shifts = speeds.map((s) => (still ? 0 : y * s));
    maxShift = Math.max(maxShift, Math.max(...shifts) - Math.min(...shifts));
    if (!PRM) LAYERS.forEach(([n], i) => { $(`[data-layer="${n}"]`).style.transform = `translateY(${shifts[i]}px)`; });
    report();
  };
  let queued = false;
  scroller.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }, { passive: true });
  vp.querySelectorAll('input[type=checkbox]').forEach((c) => c.addEventListener('change', () => { maxShift = 0; frame(); }));
  out.textContent = 'Scroll the page below and watch the layers.';
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
