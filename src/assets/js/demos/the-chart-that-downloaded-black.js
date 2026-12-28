import { wireToggleDemo } from './_demo-utils.js';

function drawChart(withBackground) {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 120;
  const context = canvas.getContext('2d');
  if (withBackground) {
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.fillStyle = 'navy';
  [40, 70, 55, 90].forEach((height, i) => context.fillRect(24 + i * 54, 112 - height, 32, height));
  context.font = '14px sans-serif';
  context.fillText('Sales by week', 8, 16);
  return canvas;
}

export function initDemo(root) {
  const draw = (vp, withBackground) => {
    vp.innerHTML = `<img class="dk-border" alt="The downloaded chart">
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status">Reading the file.</p>`;
    const image = vp.querySelector('img');
    image.style.maxWidth = '100%';
    image.addEventListener('load', () => {
      // Draw the exported file again and read a pixel where nothing was painted.
      const check = document.createElement('canvas');
      check.width = image.naturalWidth;
      check.height = image.naturalHeight;
      const context = check.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      const [red, green, blue] = context.getImageData(4, 60, 1, 1).data;
      const black = red + green + blue < 60;
      vp.querySelector('[role="status"]').innerHTML = `The empty area of the file is <strong class="${black ? 'dk-bad' : 'dk-ok'}">${black ? 'black' : 'white'}</strong>.`;
    });
    image.src = drawChart(withBackground).toDataURL('image/jpeg', 0.92);
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
