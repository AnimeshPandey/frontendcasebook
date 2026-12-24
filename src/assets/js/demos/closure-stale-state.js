import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  function setup(vp, useRef) {
    let stateRef = { count: 0 };  // mutable ref, always current
    let closureCount = 0;         // captured at handler creation: stale
    let log = [];

    function draw() {
      const disp = vp.querySelector('#cbk-count');
      const logEl = vp.querySelector('#cbk-log');
      if (disp) disp.textContent = useRef ? stateRef.count : closureCount;
      if (logEl) logEl.innerHTML = log.slice(0, 5).join('<br>');
    }

    vp.innerHTML = `<div class="dk-p-14-16">
<p class="dk-fs-11 dk-faint dk-m-b12">
  ${useRef ? '✓ Updater function: always starts from the latest count' : '✗ Handler created once: it only ever sees 0'}
</p>
<div class="dk-flex dk-items-center dk-gap-16 dk-mb-14">
  <div class="dk-text-center">
    <p class="dk-m-b4 dk-fs-11 dk-faint">Count</p>
    <p class="dk-m-0 dk-fs-32 dk-fw-700 dk-ink" id="cbk-count">0</p>
  </div>
  <div class="dk-flex dk-col dk-gap-6">
    <button class="dk-btn dk-btn--primary" id="cbk-inc">+1</button>
    <button class="dk-btn" id="cbk-reset">Reset</button>
  </div>
</div>
<div class="dk-fs-11 dk-faint" id="cbk-log"></div>
</div>`;

    // Wire buttons after initial render
    const capturedBase = 0;  // closure captures this

    vp.querySelector('#cbk-inc').addEventListener('click', () => {
      if (useRef) {
        stateRef.count += 1;
        log.unshift(`+1 → ${stateRef.count} (latest: ${stateRef.count - 1} + 1)`);
      } else {
        // Stale closure: always adds 1 to the captured 0
        const next = capturedBase + 1;
        log.unshift(`+1 → ${next} (stale: 0 + 1 again)`);
        closureCount = next;
      }
      draw();
    });

    vp.querySelector('#cbk-reset').addEventListener('click', () => {
      stateRef.count = 0;
      closureCount = 0;
      log = [];
      draw();
    });

    draw();
  }

  wireToggleDemo(root, {
    renderBroken: vp => setup(vp, false),
    renderFixed:  vp => setup(vp, true),
  });
}
