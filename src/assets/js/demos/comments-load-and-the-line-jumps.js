import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// The first row that shows in the box, and how far its top is from the box's top.
export function captureAnchor(box) {
  const top = box.getBoundingClientRect().top + box.clientTop; // inside the border
  const row = [...box.querySelectorAll('[data-line]')].find((el) => el.getBoundingClientRect().bottom > top + 1);
  return { id: row.dataset.line, offset: row.getBoundingClientRect().top - top };
}

export function restoreAnchor(box, anchor) {
  const row = box.querySelector(`[data-line="${anchor.id}"]`);
  box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientTop - anchor.offset;
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">A code review: comments arrive above the line you are reading</p>
      <div class="dk-mt-6 dk-h-200 dk-overflow-auto dk-overflow-anchor-none dk-border dk-r-8" data-box tabindex="0" aria-label="Changed lines, scrollable"></div>
      <div class="dk-mt-8">${btn('Load the comments', 'data-load', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const box = vp.querySelector('[data-box]');
    box.style.position = 'relative';
    const render = (comments) => {
      box.innerHTML = Array.from({ length: 40 }, (_, i) => {
        const line = i + 1;
        const note = comments && line <= 8 && line % 2 === 0 ? '<div class="dk-mt-6">Comment: please rename this.</div>' : '';
        return `<div class="dk-p-8 dk-border-b dk-fs-13" data-line="${line}">Line ${line}${note}</div>`;
      }).join('');
    };
    const topLine = () => captureAnchor(box).id;
    render(false);
    const start = box.querySelector('[data-line="20"]');
    box.scrollTop = start.offsetTop;

    vp.querySelector('[data-load]').addEventListener('click', (event) => {
      event.currentTarget.disabled = true; // the comments arrive once
      const before = topLine();
      const pixels = box.scrollTop;
      const anchor = captureAnchor(box);
      render(true);
      if (fixed) restoreAnchor(box, anchor);
      else box.scrollTop = pixels; // keeps the pixel, loses the line
      const after = topLine();
      vp.querySelector('[data-out]').innerHTML = `Top line was ${before}, now ${after}. ${before === after
        ? '<strong class="dk-ok">You kept your place.</strong>'
        : '<strong class="dk-bad">The text jumped under your eyes.</strong>'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
