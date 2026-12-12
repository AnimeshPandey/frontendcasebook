import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DUR = 250;
const PLAN = {
  broken: { step: 100, cap: Infinity, onScreen: Infinity },
  fixed: { step: 30, cap: 5, onScreen: 7 },
};
const WHO = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli', 'Fatima', 'Gus', 'Hana'];

function setup(vp, mode) {
  const plan = PLAN[mode];
  let count = 24;
  let started = 0;
  vp.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;font-size:13px;">
      <label style="display:flex;gap:6px;align-items:center;">Items <input type="range" data-n min="5" max="40" value="${count}" style="width:120px;"> <span data-nv>${count}</span></label>
      <button type="button" data-play style="${BTN}font-weight:600;">Open notifications</button>
    </div>
    <ul data-list style="list-style:none;margin:8px 0 0;padding:0;height:230px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;"></ul>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const out = $('[data-out]');
  const delay = (i) => (i < plan.onScreen ? Math.min(i, plan.cap) * plan.step : null);

  $('[data-n]').addEventListener('input', (e) => { count = +e.target.value; $('[data-nv]').textContent = count; });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if (!li || !started) return;
    const t = performance.now() - started;
    const ready = +li.dataset.ready;
    out.innerHTML = t < ready
      ? `<strong style="color:${BAD};">You clicked item ${+li.dataset.i + 1} before it had finished appearing</strong> (${Math.round(t)} ms in, it is ready at ${ready} ms).`
      : `Item ${+li.dataset.i + 1} opened.`;
  });

  $('[data-play]').addEventListener('click', () => {
    list.innerHTML = Array.from({ length: count }, (_, i) => `<li data-i="${i}" tabindex="0" style="padding:8px 10px;border-bottom:1px solid var(--casebook-border);font-size:13px;cursor:pointer;">${WHO[i % WHO.length]} commented on your plan</li>`).join('');
    started = performance.now();
    let last = 0;
    [...list.children].forEach((li, i) => {
      const d = delay(i);
      const total = PRM || d === null ? 0 : d + DUR;
      li.dataset.ready = total;
      last = Math.max(last, total);
      if (PRM || d === null) return;
      li.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: DUR, delay: d, easing: 'ease-out', fill: 'backwards' });
    });
    out.innerHTML = PRM
      ? 'Reduced motion is on, so every item appears at once.'
      : `The last item is ready after <strong style="color:${last > 500 ? BAD : OK};">${last} ms</strong>. ${mode === 'fixed' ? `Only the first ${plan.onScreen} items animate, and the delay stops growing after item ${plan.cap + 1}.` : `Each item waits ${plan.step} ms longer than the one before.`} Try clicking an item quickly.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
