import { wireToggleDemo } from './_demo-utils.js';

// The underline each page gives its own buttons.
const PAGES = { Settings: 'dashed', Billing: 'dotted' };

const draw = (vp, scoped) => {
  vp.innerHTML = `<div class="cbk-order">
    <style>.cbk-order .cbk-btn { min-height:44px; padding:0 16px; border:2px solid currentColor; border-radius:8px; background:transparent; color:inherit; font:inherit; }
      .cbk-order .cbk-label { text-decoration:underline solid; text-decoration-thickness:3px; text-underline-offset:4px; }</style>
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Home has a button with a solid underline. Settings and Billing each load a stylesheet the first time you open them.</p>
    <p class="dk-mt-8 dk-m-0">Home: <button type="button" class="cbk-btn" data-home><span class="cbk-label">Save</span></button></p>
    <p class="dk-flex dk-wrap dk-gap-8 dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-visit="Settings">Open Settings</button><button type="button" class="dk-btn dk-btn--primary" data-visit="Billing">Open Billing</button><button type="button" class="dk-btn" data-reload>Reload</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p></div>`;
  const label = vp.querySelector('[data-home] .cbk-label');
  const status = vp.querySelector('[data-state]');
  const report = (visited) => {
    const style = getComputedStyle(label).textDecorationStyle;
    status.textContent = `${visited} The Home button's underline is ${style}.`;
    status.className = style === 'solid' ? 'dk-ok' : 'dk-bad';
  };
  vp.querySelectorAll('[data-visit]').forEach((button) => button.addEventListener('click', () => {
    const page = button.dataset.visit;
    if (!vp.querySelector(`style[data-page="${page}"]`)) {
      const sheet = document.createElement('style');
      sheet.dataset.page = page;
      const scope = scoped ? `.cbk-${page.toLowerCase()} ` : '';
      sheet.textContent = `.cbk-order ${scope}.cbk-btn .cbk-label { text-decoration-style:${PAGES[page]}; }`;
      vp.querySelector('.cbk-order').append(sheet);
    }
    report(`You opened ${page}.`);
  }));
  vp.querySelector('[data-reload]').addEventListener('click', () => {
    vp.querySelectorAll('style[data-page]').forEach((sheet) => sheet.remove());
    report('Reloaded.');
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
