import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Open the dialog, then scroll or swipe on the dimmed area around it.</p>
      <div class="dk-mt-8">${btn('Open the dialog', 'data-open', true)}</div>
      <dialog class="dk-border dk-r-8 dk-bg dk-ink" aria-label="Delivery details">
        <p class="dk-m-0 dk-fs-13 dk-lh-15">Delivery details</p>
        <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-moved>The page behind has not moved.</p>
        <form method="dialog" class="dk-mt-10">${btn('Close', 'type="submit" value="close"', true)}</form>
      </dialog>`;
    const dialog = vp.querySelector('dialog');
    const out = vp.querySelector('[data-moved]');
    const page = document.documentElement;
    let start = 0;
    const measure = () => {
      const moved = Math.round(Math.abs(window.scrollY - start));
      out.innerHTML = moved
        ? `<strong class="dk-bad">The page behind has moved ${moved} px.</strong>`
        : 'The page behind has not moved.';
    };
    vp.querySelector('button[data-open]').addEventListener('click', () => {
      start = window.scrollY;
      if (fixed) {
        page.style.scrollbarGutter = 'stable';
        page.style.overflow = 'hidden';
      }
      measure();
      window.addEventListener('scroll', measure, { passive: true });
      dialog.showModal();
    });
    dialog.addEventListener('close', () => {
      window.removeEventListener('scroll', measure);
      page.style.overflow = '';
      page.style.scrollbarGutter = '';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
