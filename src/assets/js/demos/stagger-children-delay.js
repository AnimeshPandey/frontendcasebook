import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-gap-8 dk-wrap dk-items-center dk-fs-13">
      <label style="display:flex;gap:6px;align-items:center;">Items <input type="range" data-n min="5" max="40" value="${count}" style="width:120px;"> <span data-nv>${count}</span></label>
      <button class="dk-btn" type="button" data-play>Open notifications</button>
    </div>
    <ul data-list style="list-style:none;margin:8px 0 0;padding:0;height:230px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;"></ul>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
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
      ? `<strong class="dk-bad">You clicked item ${+li.dataset.i + 1} before it had finished appearing</strong> (${Math.round(t)} ms in, it is ready at ${ready} ms).`
      : `Item ${+li.dataset.i + 1} opened.`;
  });

  $('[data-play]').addEventListener('click', () => {
    list.innerHTML = Array.from({ length: count }, (_, i) => `<li class="dk-p-8-10 dk-border-b dk-fs-13 dk-pointer" data-i="${i}" tabindex="0">${WHO[i % WHO.length]} commented on your plan</li>`).join('');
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
