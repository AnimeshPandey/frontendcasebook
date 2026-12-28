import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// Three boxes in world coordinates: the numbers the drawing code uses.
export const BOXES = [
  { name: 'Red', x: 20, y: 20, w: 60, h: 40, fill: 'rgb(200, 60, 60)' },
  { name: 'Green', x: 100, y: 50, w: 60, h: 40, fill: 'rgb(40, 130, 80)' },
  { name: 'Blue', x: 60, y: 100, w: 60, h: 40, fill: 'rgb(50, 90, 190)' },
];

export const hit = ({ x, y }) => BOXES.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)?.name ?? 'nothing';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13" data-zoomline></p>
      <canvas class="dk-mt-8 dk-border" data-canvas width="300" height="200" aria-label="Three coloured boxes"></canvas>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Zoom and pan', 'data-zoom')}${btn('Click the middle of Blue', 'data-blue', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const canvas = vp.querySelector('[data-canvas]');
    const out = vp.querySelector('[data-out]');
    canvas.style.width = '100%';
    canvas.style.maxWidth = '300px';
    const ratio = window.devicePixelRatio || 1;
    canvas.width = 300 * ratio;
    canvas.height = 200 * ratio;
    const ctx = canvas.getContext('2d');
    let view = { zoom: 1, x: 0, y: 0 };

    const paint = () => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(ratio * view.zoom, 0, 0, ratio * view.zoom, ratio * view.x, ratio * view.y);
      for (const box of BOXES) {
        ctx.fillStyle = box.fill;
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }
      vp.querySelector('[data-zoomline]').textContent = `Zoom ${view.zoom}x, pan ${view.x}, ${view.y}`;
    };

    const pick = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      let point;
      if (fixed) {
        // Pointer to canvas pixels, then back through the transform the drawing used.
        const pixels = {
          x: (clientX - rect.left - canvas.clientLeft) * (canvas.width / canvas.clientWidth),
          y: (clientY - rect.top - canvas.clientTop) * (canvas.height / canvas.clientHeight),
        };
        point = ctx.getTransform().inverse().transformPoint(pixels);
      } else {
        // Compares screen distances with world coordinates.
        point = { x: clientX - rect.left - canvas.clientLeft, y: clientY - rect.top - canvas.clientTop };
      }
      out.innerHTML = `You picked: <strong>${hit(point)}</strong>`;
    };

    canvas.addEventListener('click', (event) => pick(event.clientX, event.clientY));
    vp.querySelector('[data-zoom]').addEventListener('click', () => {
      view = view.zoom === 1 ? { zoom: 1.5, x: -10, y: -110 } : { zoom: 1, x: 0, y: 0 };
      out.textContent = '';
      paint();
    });
    vp.querySelector('[data-blue]').addEventListener('click', () => {
      // Where Blue's middle is on screen right now.
      const rect = canvas.getBoundingClientRect();
      const blue = BOXES[2];
      const shown = canvas.clientWidth / 300;
      pick(rect.left + canvas.clientLeft + ((blue.x + blue.w / 2) * view.zoom + view.x) * shown,
        rect.top + canvas.clientTop + ((blue.y + blue.h / 2) * view.zoom + view.y) * shown);
    });
    paint();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
