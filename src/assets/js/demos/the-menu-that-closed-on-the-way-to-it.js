import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, bridged) => {
  vp.innerHTML = `<div class="dk-h-150">
      <div class="dk-relative dk-inline-block" data-menu>
        <button type="button" class="dk-btn dk-block" data-trigger>Products</button>
        <div class="dk-absolute dk-left-0" data-drop hidden>
          <div class="dk-border dk-r-8 dk-p-8 dk-fs-13 dk-lh-15 dk-bg-surface dk-nowrap">
            <a href="#kettles">Kettles</a><br><a href="#toasters">Toasters</a>
          </div>
        </div>
      </div>
    </div>
    <p class="dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-measure>Measure the gap</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const menu = vp.querySelector('[data-menu]');
  const trigger = vp.querySelector('[data-trigger]');
  const drop = vp.querySelector('[data-drop]');
  const status = vp.querySelector('[data-state]');
  // The only difference: a gap outside the box, or the same space inside it.
  drop.style.top = bridged ? '100%' : 'calc(100% + 16px)';
  if (bridged) drop.style.paddingTop = '16px';
  const show = (open) => { drop.hidden = !open; };
  menu.addEventListener('mouseenter', () => show(true));
  menu.addEventListener('mouseleave', () => show(false));
  menu.addEventListener('focusin', () => show(true));
  menu.addEventListener('focusout', (event) => { if (!menu.contains(event.relatedTarget)) show(false); });
  menu.addEventListener('keydown', (event) => { if (event.key === 'Escape') show(false); });
  trigger.addEventListener('click', () => show(true));
  drop.addEventListener('click', (event) => event.preventDefault());
  vp.querySelector('[data-measure]').addEventListener('click', () => {
    show(true);
    const gap = Math.round(drop.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom);
    status.textContent = gap > 0
      ? `${gap}px under the button belong to neither box. Rest there and the menu closes.`
      : 'No gap: the menu box starts where the button ends.';
    status.className = gap > 0 ? 'dk-bad' : 'dk-ok';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
