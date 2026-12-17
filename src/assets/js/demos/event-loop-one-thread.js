import { wireToggleDemo } from './_demo-utils.js';

const WORK_MS = 1500;
const CHUNK_MS = 10;

const spin = ms => { const end = performance.now() + ms; while (performance.now() < end); };
const pause = ms => new Promise(r => setTimeout(r, ms));
const num = n => Math.round(n).toLocaleString('en');

export function initDemo(root) {
  function setup(vp, yielding) {
    const box = 'padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;min-height:44px;box-sizing:border-box;';
    vp.innerHTML = `<div style="padding:14px 16px;">
<p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 10px;">${yielding ? `1.5 seconds of work in ${WORK_MS / CHUNK_MS} pieces of ${CHUNK_MS} ms, with a pause after each.` : '1.5 seconds of work in one piece.'} Press the button, then try to type.</p>
<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
  <button type="button" data-run style="${box}padding:5px 14px;background:var(--casebook-surface-2);font-size:13px;font-weight:600;cursor:pointer;color:var(--casebook-ink);">Run the work</button>
  <input type="text" aria-label="Type here while it runs" placeholder="Type while it runs" autocomplete="off" style="${box}flex:1;min-width:150px;font-size:16px;background:var(--casebook-surface);color:var(--casebook-ink);">
</div>
<p style="margin:0;font-size:12px;color:var(--casebook-ink-muted);">Stopwatch <span data-clock style="display:block;font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;color:var(--casebook-ink);">0 ms</span></p>
<p data-out aria-live="polite" style="font-size:13px;line-height:1.5;min-height:60px;margin:8px 0 0;color:var(--casebook-ink);">The stopwatch is drawn once per frame. If it stops, the page can't paint.</p>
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
