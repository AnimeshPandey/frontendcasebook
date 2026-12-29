import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // A stand in: the drawing is real, and the export applies the browser's rule
  // for an image from another origin.
  const draw = (vp, asked) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A badge with a partner logo from another host, loaded <code>${asked ? 'with' : 'without'} crossorigin="anonymous"</code>.</p>
      <canvas width="300" height="80" class="dk-w-full dk-mt-8" role="img" aria-label="An event badge"></canvas>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-logo>Draw the logo</button> <button type="button" data-export>Export the badge</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const canvas = vp.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const status = vp.querySelector('[data-state]');
    let tainted = false;
    const ink = () => getComputedStyle(canvas).color;
    if (ctx) {
      ctx.fillStyle = ink();
      ctx.font = '18px sans-serif';
      ctx.fillText('Ada Lovelace, speaker', 12, 30);
    }
    vp.querySelector('[data-logo]').addEventListener('click', () => {
      if (ctx) {
        ctx.fillStyle = ink();
        ctx.fillRect(12, 46, 60, 24);
      }
      tainted = !asked;
      status.textContent = 'Logo drawn. It looks the same either way.';
      status.className = '';
    });
    vp.querySelector('[data-export]').addEventListener('click', () => {
      status.textContent = tainted ? 'This export would throw SecurityError. The canvas is tainted.' : 'This export would work.';
      status.className = tainted ? 'dk-bad' : 'dk-ok';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
