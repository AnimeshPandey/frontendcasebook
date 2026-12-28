import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// Relative luminance and contrast ratio, as WCAG 2 defines them.
export function luminance([r, g, b]) {
  const linear = (value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE = [255, 255, 255];
const MUTED = { broken: [154, 160, 166], fixed: [95, 99, 104] };
const rgb = (c) => `rgb(${c.join(', ')})`;

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const muted = fixed ? MUTED.fixed : MUTED.broken;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">One token, used for every hint in the product</p>
      <div class="dk-mt-8"><div class="dk-p-12 dk-border dk-r-8" data-card>
        <p class="dk-m-0">Card number</p>
        <p class="dk-mt-8 dk-fs-13" data-muted>We charge you only when the parcel ships.</p>
      </div></div>
      <div class="dk-mt-8">${btn('Measure the hint', 'data-measure', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const card = vp.querySelector('[data-card]');
    card.style.background = rgb(WHITE);
    card.style.color = rgb([32, 33, 36]);
    vp.querySelector('[data-muted]').style.color = rgb(muted);
    vp.querySelector('[data-measure]').addEventListener('click', () => {
      const ratio = contrast(muted, WHITE);
      // Compare the unrounded ratio: 4.499 does not pass.
      vp.querySelector('[data-out]').innerHTML = `${ratio.toFixed(2)} to 1. ${ratio >= 4.5
        ? '<strong class="dk-ok">Passes 4.5 to 1 for normal text.</strong>'
        : '<strong class="dk-bad">Below 4.5 to 1 for normal text.</strong>'}`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
