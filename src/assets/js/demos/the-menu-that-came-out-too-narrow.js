import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, useLayout) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A menu takes its width from its button. The button is measured while its panel is still scaling in.</p>
      <div class="dk-mt-8" data-panel><button type="button" class="case-check__opt dk-border-box" data-button>Move to another project</button></div>
      <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-border dk-r-6 dk-border-box dk-p-4-6" data-menu>Menu</div>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const panel = vp.querySelector('[data-panel]');
    const button = vp.querySelector('[data-button]');
    const menu = vp.querySelector('[data-menu]');
    button.style.width = '220px';
    button.style.maxWidth = '100%';

    // The first frame of an entrance animation: drawn at 80% of its size.
    panel.style.transformOrigin = 'left top';
    panel.style.transform = 'scale(0.8)';
    const measured = useLayout ? button.offsetWidth : Math.round(button.getBoundingClientRect().width);
    menu.style.width = `${measured}px`;
    // The animation finishes.
    panel.style.transform = 'none';

    const right = measured === button.offsetWidth;
    const state = vp.querySelector('[data-state]');
    state.textContent = `Menu: ${measured} px wide. Button: ${button.offsetWidth} px wide.`;
    state.className = right ? 'dk-ok' : 'dk-bad';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
