import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // Properties are set from script so that both menus share one template.
  const style = (element, rules) => {
    for (const [property, value] of Object.entries(rules)) element.style.setProperty(property, value);
  };

  const draw = (vp, name, fallback) => {
    vp.innerHTML = `<div class="dk-border" data-box>
        <button type="button" class="dk-btn" data-trigger>Actions</button>
        <ul class="dk-border dk-m-0 dk-fs-13 dk-pl-22" data-menu><li>Rename</li><li>Share</li><li>Delete</li></ul>
      </div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    style(vp.querySelector('[data-box]'), { position: 'relative', height: '170px', overflow: 'hidden' });
    style(vp.querySelector('[data-trigger]'), { position: 'absolute', bottom: '8px', left: '8px', 'anchor-name': `--${name}` });
    style(vp.querySelector('[data-menu]'), {
      position: 'absolute', 'position-anchor': `--${name}`, 'position-area': 'bottom span-right',
      'position-try-fallbacks': fallback ? 'flip-block' : 'none',
      'box-sizing': 'border-box', width: '140px', height: '96px', 'line-height': '26px', background: 'Canvas', color: 'CanvasText',
    });
    requestAnimationFrame(() => {
      const box = vp.querySelector('[data-box]').getBoundingClientRect();
      const menu = vp.querySelector('[data-menu]').getBoundingClientRect();
      const button = vp.querySelector('[data-trigger]').getBoundingClientRect();
      const covers = menu.top < button.bottom - 1 && menu.bottom > button.top + 1;
      const result = menu.bottom > box.bottom + 1 ? 'cut off' : covers ? 'covering its button' : 'fully visible';
      const good = result === 'fully visible';
      vp.querySelector('[data-out]').innerHTML = `The menu is <strong class="${good ? 'dk-ok' : 'dk-bad'}">${result}</strong>.`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'menu-below', false),
    renderFixed: (vp) => draw(vp, 'menu-flips', true),
  });
}
