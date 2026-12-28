import { wireToggleDemo } from './_demo-utils.js';

const BUTTONS = [['Warn', 60, 100], ['Save', 140, 150], ['Info', 240, 260]];

// Contrast with white, measured from the pixel your browser paints.
export function contrastWithWhite(colour) {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data]
    .slice(0, 3)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

export function initDemo(root) {
  const draw = (vp, make) => {
    let lowest = Infinity;
    const rows = BUTTONS.map(([label, hsl, ok]) => {
      const colour = make(hsl, ok);
      const ratio = contrastWithWhite(colour);
      lowest = Math.min(lowest, ratio);
      return { label, colour, ratio };
    });
    const enough = lowest >= 4.5;
    vp.innerHTML = `${rows.map((row) => `<div class="dk-flex dk-items-center dk-gap-10 dk-mt-8"><span class="dk-p-8-10" data-chip>${row.label}</span><span class="dk-fs-13">${row.ratio.toFixed(1)} : 1</span></div>`).join('')}
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status">Lowest contrast: <strong class="${enough ? 'dk-ok' : 'dk-bad'}">${lowest.toFixed(1)}</strong>. Normal text needs 4.5.</p>`;
    vp.querySelectorAll('[data-chip]').forEach((chip, i) => {
      chip.style.background = rows[i].colour;
      chip.style.color = 'white';
      chip.style.fontWeight = '700';
      chip.style.borderRadius = '8px';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, (hue) => `hsl(${hue} 90% 40%)`),
    renderFixed: (vp) => draw(vp, (hue, okHue) => `oklch(0.5 0.1 ${okHue})`),
  });
}
