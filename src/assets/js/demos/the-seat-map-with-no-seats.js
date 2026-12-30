import { wireToggleDemo } from './_demo-utils.js';

const SEATS = ['A1', 'A2', 'A3', 'A4'];

const draw = (vp, reachable) => {
  const buttons = reachable ? SEATS.map((seat) => `<button type="button" aria-pressed="false">Seat ${seat}</button>`).join('') : '';
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The seats are drawn on a canvas. Press Tab from the first button and try to take one without the mouse.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn">Choose a row</button></p>
    <style>.cbk-seats { max-width:100%; }</style>
    <canvas class="cbk-seats dk-mt-8" width="248" height="56">${buttons}</canvas>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary">Pay</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>No seats taken.</strong></p>`;
  const canvas = vp.querySelector('canvas');
  const status = vp.querySelector('[data-state]');
  const pen = canvas.getContext('2d');
  const taken = new Set();
  const controls = [...canvas.querySelectorAll('button')];
  const paint = () => {
    const ink = getComputedStyle(canvas).color;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    SEATS.forEach((seat, i) => {
      const x = 4 + i * 62;
      pen.strokeStyle = ink;
      pen.fillStyle = ink;
      pen.lineWidth = 2;
      pen.strokeRect(x, 4, 48, 48);
      // A taken seat is filled, and its name is cut out of the fill.
      if (taken.has(seat)) {
        pen.fillRect(x, 4, 48, 48);
        pen.globalCompositeOperation = 'destination-out';
      }
      pen.font = '16px sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(seat, x + 24, 28);
      pen.globalCompositeOperation = 'source-over';
      if (controls[i]) {
        pen.beginPath();
        pen.rect(x - 1, 2, 50, 52);
        pen.drawFocusIfNeeded(controls[i]);
      }
    });
  };
  const toggle = (i) => {
    const seat = SEATS[i];
    if (taken.has(seat)) taken.delete(seat); else taken.add(seat);
    controls[i]?.setAttribute('aria-pressed', String(taken.has(seat)));
    status.textContent = taken.size ? `Taken: ${SEATS.filter((s) => taken.has(s)).join(', ')}.` : 'No seats taken.';
    paint();
  };
  canvas.addEventListener('click', (event) => {
    // A key press on a button inside the canvas also arrives here, and it has no position.
    if (event.target !== canvas) return;
    const i = Math.floor((event.offsetX * (canvas.width / canvas.clientWidth) - 4) / 62);
    if (i >= 0 && i < SEATS.length) toggle(i);
  });
  controls.forEach((button, i) => {
    button.addEventListener('click', () => toggle(i));
    button.addEventListener('focus', paint);
    button.addEventListener('blur', paint);
  });
  paint();
  // A canvas keeps its pixels, so a new theme or forced colours means painting again.
  const forced = matchMedia('(forced-colors: active)');
  const repaint = () => {
    if (canvas.isConnected) return paint();
    themes.disconnect();
    forced.removeEventListener('change', repaint);
  };
  const themes = new MutationObserver(repaint);
  themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look', 'class'] });
  forced.addEventListener('change', repaint);
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
