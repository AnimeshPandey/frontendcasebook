import { wireToggleDemo } from './_demo-utils.js';

const WAIT_MS = 2000;

const bar = (w, h = 12) => `<div class="cbk-skel dk-r-6" style="width:${w};height:${h}px;"></div>`;

const spinner = (still) => `<div class="dk-h-56 dk-flex dk-items-center dk-justify-center">
  <div style="width:28px;height:28px;border:3px solid var(--casebook-border);border-top-color:var(--casebook-accent);border-radius:50%;${still ? '' : 'animation:cbk-spin .8s linear infinite;'}"></div></div>`;

const skeleton = `<div class="dk-h-148 dk-border-box dk-p-16 dk-flex dk-col dk-gap-10 dk-border dk-r-8 dk-bg-surface">${bar('45%', 18)}${bar('92%')}${bar('78%')}${bar('35%', 32)}</div>`;

const content = `<div class="dk-h-148 dk-border-box dk-p-16 dk-flex dk-col dk-gap-10 dk-border dk-r-8 dk-bg-surface dk-ink dk-fs-13 dk-lh-15">
  <strong class="dk-fs-15">Weekly orders</strong><span>1,284 orders, 42 more than last week. Most of them came in on Friday evening.</span></div>`;

export function initDemo(root) {
  let timer;

  function run(vp, loader, still) {
    clearTimeout(timer);
    vp.innerHTML = `<style>
@keyframes cbk-spin{to{transform:rotate(360deg)}}
@keyframes cbk-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
.cbk-skel{background:linear-gradient(90deg,var(--casebook-surface-2) 25%,var(--casebook-border) 50%,var(--casebook-surface-2) 75%);background-size:200% 100%;${still ? '' : 'animation:cbk-shimmer 1.8s ease-in-out infinite;'}}
</style>
<div class="dk-p-16">
  <div data-slot aria-busy="true">${loader}</div>
  <p class="dk-m-t12 dk-fs-13 dk-ink" data-below>Imagine you're reading this line while the card loads.</p>
  <p class="dk-m-8-0-12 dk-min-h-1-4em dk-fs-12 dk-muted" role="status">Loading…</p>
  <button class="dk-btn" type="button" data-again>Load again</button>
</div>`;
    const below = vp.querySelector('[data-below]');
    const before = below.offsetTop;
    vp.querySelector('[data-again]').addEventListener('click', () => run(vp, loader, still));
    timer = setTimeout(() => {
      const slot = vp.querySelector('[data-slot]');
      slot.innerHTML = content;
      slot.removeAttribute('aria-busy');
      const moved = below.offsetTop - before;
      vp.querySelector('[role="status"]').textContent = moved ? `The line moved ${moved}px when the card arrived.` : 'The line didn\'t move.';
    }, WAIT_MS);
  }

  wireToggleDemo(root, {
    renderBroken: (vp, still) => run(vp, spinner(still), still),
    renderFixed: (vp, still) => run(vp, skeleton, still),
  });
}
