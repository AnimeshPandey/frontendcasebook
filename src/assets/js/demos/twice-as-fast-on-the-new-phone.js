import { wireToggleDemo } from './_demo-utils.js';

const SPEED = 300; // pixels a second, or 5 pixels a frame at 60 frames a second

// One second of made up frame times, so a screen you do not own can be shown.
function run(hertz, step) {
  let x = 0;
  let last = 0;
  for (let frame = 1; frame <= hertz; frame += 1) {
    const now = (frame * 1000) / hertz;
    x = step(x, now - last);
    last = now;
  }
  return Math.round(x);
}

const perFrame = (x) => x + 5;
const perTime = (x, elapsed) => x + (SPEED * elapsed) / 1000;

export function initDemo(root) {
  const draw = (vp, step) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A panel should slide ${SPEED} px in one second.</p><div data-rows></div>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const moved = [60, 120].map((hertz) => {
      const px = run(hertz, step);
      const row = document.createElement('p');
      row.className = 'dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15';
      const bar = document.createElement('progress');
      bar.max = 600;
      bar.value = px;
      bar.className = 'dk-w-full';
      bar.setAttribute('aria-label', `Distance on a ${hertz} Hz screen`);
      row.append(`${hertz} Hz screen: ${px} px after one second`, document.createElement('br'), bar);
      vp.querySelector('[data-rows]').append(row);
      return px;
    });
    const same = moved[0] === moved[1];
    const state = vp.querySelector('[data-state]');
    state.textContent = same ? 'Both screens move the panel the same distance.' : 'The faster screen moves the panel twice as far.';
    state.className = same ? 'dk-ok' : 'dk-bad';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, perFrame),
    renderFixed: (vp) => draw(vp, perTime),
  });
}
