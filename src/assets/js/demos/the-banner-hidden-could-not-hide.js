import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // The banner has display:flex from the page's own CSS. Dismiss sets hidden.
  const draw = (vp, guarded) => {
    vp.innerHTML = `<div data-banner><span>Your changes were saved.</span> <button type="button">Dismiss</button></div>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">CSS: <code data-rule></code></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const banner = vp.querySelector('[data-banner]');
    const status = vp.querySelector('[data-state]');
    vp.querySelector('[data-rule]').textContent = guarded ? '.banner:not([hidden]) { display: flex }' : '.banner { display: flex }';
    const layout = () => {
      // The effect of the two CSS rules above, on this one element. It is marked
      // important because this site already has the blanket guard in its own CSS.
      if (guarded && banner.hidden) banner.style.removeProperty('display');
      else banner.style.setProperty('display', 'flex', 'important');
    };
    Object.assign(banner.style, { flexWrap: 'wrap', gap: '8px', alignItems: 'center', justifyContent: 'space-between', border: '1px solid', padding: '8px' });
    layout();
    banner.querySelector('button').addEventListener('click', () => {
      banner.hidden = true;
      layout();
      const still = banner.offsetHeight > 0;
      status.textContent = still ? 'hidden is true, and the banner is still on screen.' : 'hidden is true, and the banner is gone.';
      status.className = still ? 'dk-bad' : 'dk-ok';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
