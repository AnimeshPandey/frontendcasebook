import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export function move(list, from, to) {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    let songs = ['Echo', 'Fade', 'Drift'];
    let held = null;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Move Drift to the top without dragging</p>
      <ol class="dk-mt-8" data-list></ol>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const list = vp.querySelector('[data-list]');
    const out = vp.querySelector('[data-out]');
    const change = (from, to, focusKey) => {
      const name = songs[from];
      songs = move(songs, from, to);
      paint();
      out.textContent = `${name} is now ${songs.indexOf(name) + 1} of ${songs.length}.`;
      if (focusKey) {
        const button = list.querySelector(`[data-key="${focusKey}"]`);
        (button.disabled ? button.parentElement.querySelector('button:not(:disabled)') : button).focus();
      }
    };
    const paint = () => {
      list.innerHTML = songs.map((song, i) => `<li class="dk-p-8 dk-border-b" draggable="true" data-at="${i}">${song}${fixed ? `
        <span class="dk-flex dk-wrap dk-gap-8 dk-mt-6">${btn(`Move ${song} up`, `data-up data-key="up-${song}"${i === 0 ? ' disabled' : ''}`)}${btn(`Move ${song} down`, `data-down data-key="down-${song}"${i === songs.length - 1 ? ' disabled' : ''}`)}</span>` : ''}</li>`).join('');
      for (const row of list.children) {
        const at = Number(row.dataset.at);
        row.addEventListener('dragstart', (event) => { held = at; event.dataTransfer.setData('text/plain', songs[at]); });
        row.addEventListener('dragover', (event) => event.preventDefault());
        row.addEventListener('drop', (event) => {
          event.preventDefault();
          if (held !== null) change(held, at);
          held = null;
        });
        row.querySelector('[data-up]')?.addEventListener('click', () => change(at, at - 1, `up-${songs[at]}`));
        row.querySelector('[data-down]')?.addEventListener('click', () => change(at, at + 1, `down-${songs[at]}`));
      }
    };
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
