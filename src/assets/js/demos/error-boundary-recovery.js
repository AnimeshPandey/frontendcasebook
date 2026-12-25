/**
 * demos/error-boundary-recovery.js
 * Export: initDemo(root)
 *
 * Simulates a React error boundary wrapping a live-data widget, with and
 * without a working reset path. This is a vanilla-JS re-enactment of the
 * boundary's state machine (hasError + reset), not a real React runtime —
 * same approach as controlled-uncontrolled-inputs.js's reconciliation
 * simulation — so the demo can run standalone in this static site.
 */
import { wireToggleDemo } from './_demo-utils.js';

function widgetPanel(lastMount) {
  return `
    <div class="dk-border dk-r-8 dk-p-12 dk-bg-surface-2">
      <p class="dk-fs-12 dk-muted dk-m-b4">Live order feed</p>
      <p class="dk-fs-16 dk-fw-600 dk-m-0">Last price: $128.40</p>
      <p class="dk-fs-11 dk-faint dk-m-t6">Mounted at ${lastMount}</p>
    </div>`;
}

function fallbackPanel({ withRetry, retryHandlerId }) {
  return `
    <div style="border:1px solid var(--casebook-critical);border-radius:8px;padding:12px;background:rgba(178,59,59,0.08);">
      <p class="dk-fs-13 dk-fw-600 dk-bad dk-m-b6" data-no-mark>⚠︎ Something went wrong.</p>
      ${withRetry
        ? `<button class="dk-btn dk-btn--primary" id="${retryHandlerId}">Try again</button>`
        : `<p class="dk-fs-12 dk-muted dk-m-0">No reset wired up. Reload the page to see this widget again.</p>`}
    </div>`;
}

function renderBroken(vp) {
  // dataValid + crashed live only in this closure; once crashed is true,
  // nothing in this render path ever sets it back to false — mirrors a
  // boundary with hasError in state and no resetKeys/reset callback.
  let dataValid = true;
  let crashed = false;
  let stuckClicks = 0;

  function render() {
    vp.innerHTML = `
      <p class="dk-fs-12 dk-faint dk-m-b10">No reset path. Once caught, this stays caught.</p>
      ${crashed ? fallbackPanel({ withRetry: true, retryHandlerId: 'ebr-broken-retry' }) : widgetPanel(new Date().toLocaleTimeString())}
      <div class="dk-flex dk-gap-8 dk-mt-12 dk-wrap">
        <button class="dk-btn" id="ebr-broken-crash">Push malformed update</button>
        <button class="dk-btn" id="ebr-broken-fix">Push valid update</button>
      </div>
      <p class="dk-fs-11 dk-faint dk-mt-8 dk-min-h-14" id="ebr-broken-note">${stuckClicks > 0 ? `Clicked Try again ${stuckClicks} time(s): still stuck, nothing was wired to reset the boundary.` : ''}</p>
    `;
    vp.querySelector('#ebr-broken-crash').addEventListener('click', () => {
      dataValid = false;
      crashed = true; // boundary catches the render error, sets hasError
      render();
    });
    vp.querySelector('#ebr-broken-fix').addEventListener('click', () => {
      dataValid = true; // underlying condition is fine again...
      render(); // ...but crashed stays true regardless: no reset path reads dataValid
    });
    const retryBtn = vp.querySelector('#ebr-broken-retry');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        stuckClicks += 1; // clickable, but not wired to clear hasError or remount
        render();
      });
    }
  }

  render();
}

function renderFixed(vp) {
  let dataValid = true;
  let crashed = false;

  function render() {
    vp.innerHTML = `
      <p class="dk-fs-12 dk-faint dk-m-b10">Reset on retry, Try again attempts a genuine fresh mount.</p>
      ${crashed ? fallbackPanel({ withRetry: true, retryHandlerId: 'ebr-fixed-retry' }) : widgetPanel(new Date().toLocaleTimeString())}
      <div class="dk-flex dk-gap-8 dk-mt-12 dk-wrap">
        <button class="dk-btn" id="ebr-fixed-crash">Push malformed update</button>
        <button class="dk-btn" id="ebr-fixed-fix">Push valid update</button>
      </div>
    `;
    vp.querySelector('#ebr-fixed-crash').addEventListener('click', () => {
      dataValid = false;
      crashed = true;
      render();
    });
    vp.querySelector('#ebr-fixed-fix').addEventListener('click', () => {
      dataValid = true;
      // Does NOT clear crashed by itself — matches real React: fixing the
      // upstream condition doesn't retroactively re-render a caught tree.
      render();
    });
    const retryBtn = vp.querySelector('#ebr-fixed-retry');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        // resetErrorBoundary(): clear hasError and attempt a real re-render.
        crashed = false;
        if (!dataValid) {
          // Underlying cause is still active — the fresh attempt throws
          // again and gets re-caught. Correct behavior, not a bug.
          crashed = true;
        }
        render();
      });
    }
  }

  render();
}

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken, renderFixed });
}
