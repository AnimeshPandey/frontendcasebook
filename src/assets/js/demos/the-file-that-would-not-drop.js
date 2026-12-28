import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// What a browser does when something is released over an element:
// it delivers drop only if the last dragover was cancelled.
export function release(zone) {
  const over = new Event('dragover', { cancelable: true });
  zone.dispatchEvent(over);
  if (!over.defaultPrevented) return false;
  zone.dispatchEvent(new Event('drop', { cancelable: true }));
  return true;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Drag the card into the box, or press the button</p>
      <div class="dk-mt-8"><div class="dk-p-8 dk-border dk-r-8" draggable="true" data-card>invoice.pdf</div></div>
      <div class="dk-mt-8"><div class="dk-p-12 dk-border dk-r-8" data-zone>Drop files here</div></div>
      <div class="dk-mt-8">${btn('Let go over the box', 'data-release', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const card = vp.querySelector('[data-card]');
    const zone = vp.querySelector('[data-zone]');
    const out = vp.querySelector('[data-out]');
    let dropped = false;

    card.addEventListener('dragstart', (event) => {
      dropped = false;
      out.textContent = '';
      event.dataTransfer.setData('text/plain', 'invoice.pdf');
    });
    if (fixed) zone.addEventListener('dragover', (event) => event.preventDefault());
    zone.addEventListener('drop', (event) => {
      event.preventDefault();
      dropped = true;
      zone.textContent = 'invoice.pdf is in the box';
      out.innerHTML = '<strong class="dk-ok">The drop handler ran.</strong>';
    });
    const report = () => {
      if (!dropped) out.innerHTML = '<strong class="dk-bad">The card went back. The drop handler never ran.</strong>';
    };
    card.addEventListener('dragend', report);
    vp.querySelector('[data-release]').addEventListener('click', () => {
      dropped = false;
      release(zone);
      report();
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
