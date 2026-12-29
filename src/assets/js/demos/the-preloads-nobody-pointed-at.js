import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // Plays the events a browser sends. A scroll under a resting pointer sends
  // pointerenter for the new row and no pointermove.
  const draw = (vp, event) => {
    let row = 2;
    const loaded = new Set([row]);
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The pointer rests on the list. Each preload fetches one report.</p>
      <ul class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-rows></ul>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-scroll>Scroll 8 rows</button> <button type="button" data-move>Move the pointer</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const list = vp.querySelector('[data-rows]');
    const status = vp.querySelector('[data-state]');
    const paint = () => {
      list.textContent = '';
      for (let n = row - 1; n <= row + 2; n += 1) {
        const item = document.createElement('li');
        item.textContent = `Report ${n}${n === row ? ' (under the pointer)' : ''}${loaded.has(n) ? ': preloaded' : ''}`;
        list.append(item);
      }
      status.textContent = `Reports preloaded: ${loaded.size}`;
      status.className = loaded.size > 2 ? 'dk-bad' : 'dk-ok';
    };
    const send = (type) => {
      if (type === event) loaded.add(row);
    };
    vp.querySelector('[data-scroll]').addEventListener('click', () => {
      for (let i = 0; i < 8; i += 1) {
        row += 1;
        send('pointerenter');
      }
      paint();
    });
    vp.querySelector('[data-move]').addEventListener('click', () => {
      send('pointermove');
      paint();
    });
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'pointerenter'),
    renderFixed: (vp) => draw(vp, 'pointermove'),
  });
}
