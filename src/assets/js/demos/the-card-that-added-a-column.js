import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, span) => {
    vp.innerHTML = `<div class="dk-grid dk-gap-8" data-grid>
        <div class="dk-border dk-p-8" data-featured>Featured offer</div>
        <div class="dk-border dk-p-8">Gift cards</div>
        <div class="dk-border dk-p-8" data-last>Free returns</div>
      </div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const grid = vp.querySelector('[data-grid]');
    // A narrow container, as on a phone: only one 150px column fits.
    grid.style.maxWidth = '280px';
    grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(150px, 1fr))';
    for (const box of grid.children) box.style.minWidth = '0';
    vp.querySelector('[data-featured]').style.gridColumn = span;

    requestAnimationFrame(() => {
      const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const width = Math.round(vp.querySelector('[data-last]').getBoundingClientRect().width);
      const good = columns === 1;
      vp.querySelector('[data-out]').innerHTML = `Columns: <strong class="${good ? 'dk-ok' : 'dk-bad'}">${columns}</strong>. The last card is ${width} px wide.`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'span 2'),
    renderFixed: (vp) => draw(vp, '1 / -1'),
  });
}
