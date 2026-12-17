import { wireToggleDemo } from './_demo-utils.js';

const WAIT_MS = 2000;
const CARD = 'height:148px;box-sizing:border-box;padding:16px;display:flex;flex-direction:column;gap:10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-surface);';

const bar = (w, h = 12) => `<div class="cbk-skel" style="width:${w};height:${h}px;border-radius:6px;"></div>`;

const spinner = (still) => `<div style="height:56px;display:flex;align-items:center;justify-content:center;">
  <div style="width:28px;height:28px;border:3px solid var(--casebook-border);border-top-color:var(--casebook-accent);border-radius:50%;${still ? '' : 'animation:cbk-spin .8s linear infinite;'}"></div></div>`;

const skeleton = `<div style="${CARD}">${bar('45%', 18)}${bar('92%')}${bar('78%')}${bar('35%', 32)}</div>`;

const content = `<div style="${CARD}color:var(--casebook-ink);font-size:13px;line-height:1.5;">
  <strong style="font-size:15px;">Weekly orders</strong><span>1,284 orders, 42 more than last week. Most of them came in on Friday evening.</span></div>`;

export function initDemo(root) {
  let timer;

  function run(vp, loader, still) {
    clearTimeout(timer);
    vp.innerHTML = `<style>
@keyframes cbk-spin{to{transform:rotate(360deg)}}
@keyframes cbk-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
.cbk-skel{background:linear-gradient(90deg,var(--casebook-surface-2) 25%,var(--casebook-border) 50%,var(--casebook-surface-2) 75%);background-size:200% 100%;${still ? '' : 'animation:cbk-shimmer 1.8s ease-in-out infinite;'}}
</style>
<div style="padding:16px;">
  <div data-slot aria-busy="true">${loader}</div>
  <p data-below style="margin:12px 0 0;font-size:13px;color:var(--casebook-ink);">Imagine you're reading this line while the card loads.</p>
  <p role="status" style="margin:8px 0 12px;min-height:1.4em;font-size:12px;color:var(--casebook-ink-muted);">Loading…</p>
  <button type="button" data-again style="padding:8px 16px;min-height:44px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface-2);color:var(--casebook-ink);font-size:13px;cursor:pointer;">Load again</button>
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
