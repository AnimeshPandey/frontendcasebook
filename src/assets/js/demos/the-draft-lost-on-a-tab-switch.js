import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const PANELS = {
  write: '<label class="dk-fs-13">Your reply<br><textarea rows="3" data-draft></textarea></label>',
  help: '<p class="dk-m-0 dk-fs-13">Be kind. Quote the order number.</p>',
};

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <div class="dk-flex dk-wrap dk-gap-8">${btn('Write', 'data-tab="write"')}${btn('Guidelines', 'data-tab="help"')}</div>
      <div class="dk-mt-8" data-panels></div>`;
    const panels = vp.querySelector('[data-panels]');
    const buttons = [...vp.querySelectorAll('[data-tab]')];
    const show = (name) => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.tab === name));
      if (!fixed) {
        panels.innerHTML = PANELS[name]; // a new panel every time
        return;
      }
      for (const child of panels.children) child.hidden = true;
      let panel = panels.querySelector(`[data-panel="${name}"]`);
      if (!panel) {
        panel = document.createElement('div');
        panel.dataset.panel = name;
        panel.innerHTML = PANELS[name];
        panels.append(panel);
      }
      panel.hidden = false;
    };
    for (const b of buttons) b.addEventListener('click', () => show(b.dataset.tab));
    show('write');
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
