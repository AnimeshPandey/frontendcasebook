import { wireToggleDemo } from './_demo-utils.js';

const WORK_MS = 1500;
const CHUNK_MS = 10;

const spin = ms => { const end = performance.now() + ms; while (performance.now() < end); };
const pause = ms => new Promise(r => setTimeout(r, ms));
const num = n => Math.round(n).toLocaleString('en');

export function initDemo(root) {
  function setup(vp, yielding) {
    const box = 'padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;min-height:44px;box-sizing:border-box;';
    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-12 dk-faint dk-m-b10">${yielding ? `1.5 seconds of work in ${WORK_MS / CHUNK_MS} pieces of ${CHUNK_MS} ms, with a pause after each.` : '1.5 seconds of work in one piece.'} Press the button, then try to type.</p>
<div class="dk-flex dk-gap-8 dk-wrap dk-mb-12">
  <button class="dk-btn dk-border-box" type="button" data-run>Run the work</button>
  <input class="dk-p-8-10 dk-border dk-r-6 dk-min-h-44 dk-border-box dk-flex-1 dk-min-w-150 dk-fs-16 dk-bg-surface dk-ink" type="text" aria-label="Type here while it runs" placeholder="Keep typing" autocomplete="off">
</div>
<p class="dk-m-0 dk-fs-12 dk-muted">Stopwatch <span class="dk-block dk-fs-26 dk-fw-700 dk-tabular dk-ink" data-clock>0 ms</span></p>
<p class="dk-fs-13 dk-lh-15 dk-min-h-60 dk-m-t8 dk-ink" data-out aria-live="polite">The stopwatch is drawn once per frame. If it stops, the page can't paint.</p>
</div>`;

    const run = vp.querySelector('[data-run]');
    const clock = vp.querySelector('[data-clock]');
    const out = vp.querySelector('[data-out]');

    run.addEventListener('click', async () => {
      run.disabled = true;
      out.textContent = '';
      const t0 = performance.now();
      let last = t0, gap = 0, frames = 0, on = true;
      requestAnimationFrame(function tick() {
        const now = performance.now();
        gap = Math.max(gap, now - last);
        last = now;
        frames++;
        clock.textContent = num(now - t0) + ' ms';
        if (on) requestAnimationFrame(tick);
      });

      await pause(400);
      const start = performance.now();
      if (yielding) {
        for (let done = 0; done < WORK_MS; done += CHUNK_MS) { spin(CHUNK_MS); await pause(0); }
      } else {
        spin(WORK_MS);
      }
      const took = performance.now() - start;
      await pause(300);
      on = false;
      out.innerHTML = `The same 1,500 ms of work took <strong>${num(took)} ms</strong>. The longest the page went without painting: <strong>${num(gap)} ms</strong>. Frames drawn: ${frames}.`;
      run.disabled = false;
    });
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
