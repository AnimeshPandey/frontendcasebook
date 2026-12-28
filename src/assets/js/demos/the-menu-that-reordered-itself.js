import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// The chef's order is soup, salad, tea.
export const asObject = '{"12": "Soup", "3": "Salad", "101": "Tea"}';
export const asList = '[{"id": 12, "name": "Soup"}, {"id": 3, "name": "Salad"}, {"id": 101, "name": "Tea"}]';

export function menu(json) {
  const data = JSON.parse(json);
  return Array.isArray(data) ? data.map((item) => item.name) : Object.values(data);
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const sent = fixed ? asList : asObject;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">The server sends</p>
      <pre class="dk-mt-8 dk-fs-13 dk-break" data-sent></pre>
      <div class="dk-mt-8">${btn('Show the menu', 'data-show', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const pre = vp.querySelector('[data-sent]');
    pre.textContent = sent;
    pre.style.whiteSpace = 'pre-wrap';
    vp.querySelector('[data-show]').addEventListener('click', () => {
      const names = menu(sent);
      vp.querySelector('[data-out]').innerHTML = `The page shows <strong class="${names[0] === 'Soup' ? 'dk-ok' : 'dk-bad'}">${names.join(', ')}</strong>.`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
