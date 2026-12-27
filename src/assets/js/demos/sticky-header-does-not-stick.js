import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A real scroll box with a real sticky bar. Only the wrapper's overflow-x differs.
export function initDemo(root) {
  const draw = (vp, wrapper) => {
    const rows = Array.from({ length: 12 }, (_, i) => `<p class="dk-m-0 dk-p-8 dk-fs-13">Order ${i + 1}</p>`).join('');
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">The wrapper around this list has <code>overflow-x: ${wrapper}</code>.</p>
      <div class="dk-mt-8">${btn('Scroll the list', 'data-scroll', true)}</div>
      <div class="dk-mt-10 dk-border dk-r-8" data-box tabindex="0" role="region" aria-label="Order list">
        <div data-wrap><p class="dk-m-0 dk-p-8 dk-bg-ink dk-c-bg dk-fs-13" data-bar><strong>Order · Total</strong></p>${rows}</div>
      </div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out>Scroll the list.</p>`;
    const box = vp.querySelector('[data-box]');
    const bar = vp.querySelector('[data-bar]');
    Object.assign(box.style, { height: '12rem', overflow: 'auto' });
    Object.assign(bar.style, { position: 'sticky', top: '0' });
    vp.querySelector('[data-wrap]').style.overflowX = wrapper;
    const report = () => {
      if (box.scrollTop < 1) return;
      const stuck = bar.getBoundingClientRect().top >= box.getBoundingClientRect().top - 1;
      vp.querySelector('[data-out]').innerHTML = stuck
        ? '<strong class="dk-ok">The column header stayed at the top.</strong>'
        : '<strong class="dk-bad">The column header scrolled away with the rows.</strong>';
    };
    box.addEventListener('scroll', report);
    vp.querySelector('button[data-scroll]').addEventListener('click', () => { box.scrollTop = 160; report(); });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'hidden'),
    renderFixed: (vp) => draw(vp, 'clip'),
  });
}
