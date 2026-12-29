import { wireToggleDemo } from './_demo-utils.js';
import { status } from './kit/kit.js';

const PARTS = 5; // the model finishes one part each second

export function play({ optedOut, local = false }) {
  const buffered = !local && !optedOut;
  const arrivals = Array.from({ length: PARTS }, (_, i) => (buffered ? PARTS : i + 1));
  return { arrivals, firstAt: arrivals[0], buffered };
}

export function initDemo(root) {
  let local = false;
  let optedOut = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <div><label class="dk-check"><input type="checkbox" data-flag="local"> <span>Run on the laptop, with no proxy</span></label></div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('change', (event) => {
        if (event.target.dataset?.flag !== 'local') return;
        local = event.target.checked;
        draw(vp);
      });
    }
    const { arrivals, firstAt, buffered } = play({ optedOut, local });
    const summary = buffered ? `Nothing for ${firstAt} seconds, then all ${PARTS} parts at once.` : `First part after ${firstAt} second, then one each second.`;
    vp.querySelector('[data-out]').innerHTML = `
      <ol class="dk-m-0">${arrivals.map((at, i) => `<li>Part ${i + 1}: sent at ${i + 1} s, on screen at ${at} s.</li>`).join('')}</ol>
      <p class="dk-m-0 dk-mt-10" role="status">${status(summary, buffered ? 'bad' : 'ok')}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { optedOut = false; draw(vp); },
    renderFixed: (vp) => { optedOut = true; draw(vp); },
  });
}
