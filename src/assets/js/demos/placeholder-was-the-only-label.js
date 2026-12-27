import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const fields = [['flat', 'Flat number', '1204'], ['pin', 'PIN code', '400012'], ['code', 'Door code', '4321']];

export function initDemo(root) {
  let n = 0;
  const draw = (vp, fixed) => {
    const id = `ph-${(n += 1)}`;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">A delivery address. Fill it, then check what you typed.</p>
      <form class="dk-mt-8 dk-grid dk-gap-8 dk-max-w-300">
        ${fields.map(([key, label]) => (fixed
          ? `<div><label for="${id}-${key}">${label}</label><br><input id="${id}-${key}" name="${key}" autocomplete="off" class="dk-w-full dk-min-h-44"></div>`
          : `<input name="${key}" placeholder="${label}" autocomplete="off" class="dk-w-full dk-min-h-44">`)).join('')}
      </form>
      <div class="dk-mt-8">${btn('Fill in my answers', 'data-fill', true)} ${btn('Clear', 'data-clear')}</div>`;
    const inputs = [...vp.querySelectorAll('input')];
    vp.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
    vp.querySelector('button[data-fill]').addEventListener('click', () => inputs.forEach((input, i) => { input.value = fields[i][2]; }));
    vp.querySelector('button[data-clear]').addEventListener('click', () => inputs.forEach((input) => { input.value = ''; }));
  };
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
