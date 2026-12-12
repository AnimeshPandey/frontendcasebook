import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const LAYERS = [
  ['sky', 0.9, 'linear-gradient(#9fc5e8,#cfe2f3)', 0],
  ['hills', 0.5, '#7a9e7e', 70],
  ['trees', 0.15, '#3d6b47', 120],
];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div style="display:flex;gap:12px;flex-wrap:wrap;font-size:13px;">
      <label style="display:flex;gap:6px;align-items:center;min-height:36px;"><input type="checkbox" data-reduce> My OS asks for reduced motion</label>
      ${fixed ? '<label style="display:flex;gap:6px;align-items:center;min-height:36px;"><input type="checkbox" data-pause> Pause motion on this site</label>' : ''}
    </div>
    <div data-scroll tabindex="0" aria-label="Travel page, scrollable" style="margin-top:6px;height:240px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;">
      <div style="position:relative;height:200px;overflow:hidden;">
        ${LAYERS.map(([n, , bg, top]) => `<div data-layer="${n}" aria-hidden="true" style="position:absolute;left:-10%;right:-10%;top:${top}px;height:${n === 'sky' ? 260 : 220}px;background:${bg};${n === 'sky' ? '' : 'border-radius:50% 50% 0 0;'}"></div>`).join('')}
        <h3 style="position:absolute;left:12px;bottom:12px;margin:0;font-size:18px;color:#fff;text-shadow:0 1px 3px #000;">Walks in the Dales</h3>
      </div>
      <div style="padding:10px;font-size:13px;line-height:1.6;">${'Routes, maps and where to stay. '.repeat(30)}</div>
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroll]');
  const out = $('[data-out]');
  let maxShift = 0;

  const report = () => {
    const reduce = $('[data-reduce]').checked;
    const paused = $('[data-pause]')?.checked;
    const moving = !(fixed && (reduce || paused));
    out.innerHTML = moving
      ? `Largest gap between layers so far: <strong style="color:${maxShift > 40 ? BAD : OK};">${Math.round(maxShift)} px</strong>.${reduce && !fixed ? ` <strong style="color:${BAD};">The page ignores the reduced motion setting.</strong>` : ''}${PRM ? ' Your device asks for reduced motion, so this demo only reports the numbers and keeps the layers still.' : ''}`
      : `<strong style="color:${OK};">The layers stay still</strong> because ${reduce ? 'the OS asks for reduced motion' : 'motion is paused on this site'}. The page scrolls normally.`;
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
