import { wireToggleDemo } from './_demo-utils.js';

const MAX_Z = 2147483647;

export function initDemo(root) {
  function setup(vp, portal) {
    const panel = `<div class="dk-absolute dk-top-56 dk-p-10-12 dk-border-box dk-bg-accent dk-on-accent dk-r-6 dk-fs-13 dk-lh-15" data-panel style="${portal ? 'left:12%;width:70%' : 'left:30%;width:175%'};">Menu<br><span data-z></span></div>`;
    const btn = 'padding:5px 14px;background:var(--casebook-surface-2);border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;cursor:pointer;min-height:44px;color:var(--casebook-ink);';
    vp.innerHTML = `<div class="dk-p-14-16">
<div class="dk-relative dk-h-170 dk-r-6 dk-overflow-hidden dk-border" data-scene>
  <div class="dk-absolute dk-inset-0-60pct-0-0 dk-transform-translatex-0 dk-bg-surface-2 dk-p-10 dk-border-box dk-fs-12 dk-ink">Sidebar<br>transform${portal ? '' : panel}</div>
  <div class="dk-absolute dk-inset-0-0-0-40pct dk-z-1 dk-bg-surface dk-border-left-1-solid-border dk-p-10 dk-border-box dk-fs-12 dk-ink" data-main>Content<br>z-index: 1</div>
  ${portal ? panel : ''}
</div>
<button class="dk-btn dk-mt-12" type="button" data-raise>Raise the menu's z-index</button>
<p class="dk-fs-13 dk-lh-15 dk-m-t10 dk-min-h-40 dk-ink" data-out aria-live="polite"></p>
</div>`;

    const menu = vp.querySelector('[data-panel]');
    const main = vp.querySelector('[data-main]');
    const raise = vp.querySelector('[data-raise]');
    let z = portal ? 2 : 10;

    function show() {
      menu.style.zIndex = z;
      vp.querySelector('[data-z]').textContent = 'z-index: ' + z.toLocaleString('en');
      const m = menu.getBoundingClientRect();
      const c = main.getBoundingClientRect();
      const at = document.elementsFromPoint((c.left + m.right) / 2, m.top + m.height / 2).find(e => e === main || menu.contains(e));
      const where = portal ? 'The menu sits outside the sidebar, next to the content.' : 'The menu sits inside the sidebar, and the whole sidebar is below the content.';
      out.textContent = `Menu z-index: ${z.toLocaleString('en')}. On top where they cross: ${at === main ? 'the content' : at ? 'the menu' : 'scroll here to check'}. ${where}`;
      raise.disabled = z >= MAX_Z;
    }
    const out = vp.querySelector('[data-out]');
    raise.addEventListener('click', () => { z = Math.min(z * 100, MAX_Z); show(); });
    show();
    new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); show(); } }, { threshold: 0.9 }).observe(menu.closest('[data-scene]'));
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
