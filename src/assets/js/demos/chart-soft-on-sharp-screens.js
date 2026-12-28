import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const W = 200;
const H = 80;

function chart(canvas, ratio) {
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  const g = canvas.getContext('2d');
  g.scale(ratio, ratio); // keep drawing in CSS pixels
  const ink = getComputedStyle(canvas).color; // follows the theme
  g.fillStyle = ink;
  g.font = '11px system-ui, sans-serif';
  g.fillText('Orders 1,284', 6, 14);
  g.strokeStyle = ink;
  g.lineWidth = 1;
  g.beginPath();
  [60, 42, 50, 28, 36, 20].forEach((y, i) => g.lineTo(8 + i * 36, y));
  g.stroke();
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    // Pretend the screen has at least two device pixels for each CSS pixel, so the
    // difference shows on any screen.
    const screenRatio = Math.max(2, window.devicePixelRatio || 1);
    const ratio = fixed ? screenRatio : 1;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Magnified four times:</p>
      <canvas data-lens class="dk-border" width="${Math.round(60 * 4 * screenRatio)}" height="${Math.round(20 * 4 * screenRatio)}" role="img" aria-label="Magnified text from the chart"></canvas>
      <canvas data-chart class="dk-border dk-mt-8" role="img" aria-label="Orders over six weeks, rising"></canvas>
      <div class="dk-mt-8">${btn('Count the pixels', 'data-count', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const source = vp.querySelector('[data-chart]');
    // The border must not eat into the drawing area, or the pixels are resampled.
    source.style.boxSizing = 'content-box';
    source.style.width = `${W}px`;
    source.style.height = `${H}px`;
    chart(source, ratio);
    const lens = vp.querySelector('[data-lens]');
    lens.style.boxSizing = 'content-box';
    lens.style.width = '240px';
    lens.style.height = '80px';
    lens.getContext('2d').drawImage(source, 0, 0, 60 * ratio, 20 * ratio, 0, 0, lens.width, lens.height);
    vp.querySelector('[data-count]').addEventListener('click', () => {
      vp.querySelector('[data-out]').innerHTML = `Canvas holds ${source.width} by ${source.height} pixels for ${W} by ${H} CSS pixels. This demo pretends the screen is at least 2x. `
        + (source.width < W * screenRatio
          ? '<strong class="dk-bad">Too few pixels there, so soft.</strong>'
          : '<strong class="dk-ok">Enough pixels to stay sharp.</strong>');
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
