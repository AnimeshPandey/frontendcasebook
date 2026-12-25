/**
 * demos/etag-conditional.js
 * Export: initDemo(root)
 * Broken: every simulated poll sends a plain GET and gets a full body back,
 *         regardless of whether the underlying data changed.
 * Fixed:  after the first poll, every request sends If-None-Match with the
 *         last-seen ETag; the simulated server replies 304 with a 0-byte
 *         body whenever the data version hasn't advanced.
 * The "server" here is simulated client-side (no real network — this
 * project has no backend to poll), but the request/response cycle and the
 * byte-transfer accounting it drives are modeled on the real HTTP protocol.
 */

const BODY_SIZE = 2400; // bytes: simulated JSON payload size

function setup(vp, conditional) {
  let etag = null;
  let pollCount = 0;
  let totalBytes = 0;
  let dataVersion = 0;

  vp.innerHTML = `
    <div class="dk-p-6-4">
      <div class="dk-flex dk-gap-10 dk-items-center dk-wrap dk-mb-12">
        <button class="dk-btn dk-btn--primary" id="cbk-etag-poll" type="button">
          Poll /api/summary
        </button>
        <span class="dk-fs-11-5 dk-faint" id="cbk-etag-total">Total transferred: 0 B across 0 polls</span>
      </div>
      <div class="dk-mono-ui dk-fs-11-5 dk-lh-16 dk-bg-surface-2 dk-border dk-r-6 dk-p-10 dk-max-h-180 dk-overflow-y-auto dk-pre-wrap" id="cbk-etag-log"></div>
    </div>`;

  const btn = vp.querySelector('#cbk-etag-poll');
  const log = vp.querySelector('#cbk-etag-log');
  const totalEl = vp.querySelector('#cbk-etag-total');
  if (!btn || !log) return;

  function line(text) {
    const p = document.createElement('div');
    p.textContent = text;
    log.appendChild(p);
    log.scrollTop = log.scrollHeight;
  }

  btn.addEventListener('click', () => {
    pollCount++;
    // Simulated backend: the underlying data actually changes every 4th poll.
    if (pollCount === 1 || pollCount % 4 === 0) dataVersion++;
    const currentEtag = 'W/"v' + dataVersion + '"';

    if (!conditional) {
      line(`GET /api/summary`);
      line(`  → 200 OK: ${BODY_SIZE} B body`);
      totalBytes += BODY_SIZE;
    } else if (etag && etag === currentEtag) {
      line(`GET /api/summary`);
      line(`  If-None-Match: ${etag}`);
      line(`  → 304 Not Modified: 0 B body`);
    } else {
      line(`GET /api/summary${etag ? `\n  If-None-Match: ${etag}` : ''}`);
      line(`  → 200 OK, ETag: ${currentEtag}, ${BODY_SIZE} B body`);
      totalBytes += BODY_SIZE;
    }
    etag = currentEtag;

    if (totalEl) {
      totalEl.textContent = `Total transferred: ${(totalBytes / 1000).toFixed(1)} KB across ${pollCount} poll${pollCount === 1 ? '' : 's'}`;
    }
  });
}

export function initDemo(root) {
  const viewport = root.querySelector('#demo-viewport, .case-demo__viewport');
  const stateLabel = root.querySelector('.case-demo__state-label');
  const brokenBtn = root.querySelector('[data-demo-state="broken"]');
  const fixedBtn = root.querySelector('[data-demo-state="fixed"]');

  function render(state) {
    if (viewport) setup(viewport, state === 'fixed');
    if (stateLabel) {
      const lbl = state === 'broken' ? brokenBtn : fixedBtn;
      if (lbl) stateLabel.textContent = 'Showing: ' + lbl.textContent.trim();
    }
    if (brokenBtn) brokenBtn.setAttribute('aria-pressed', state === 'broken' ? 'true' : 'false');
    if (fixedBtn) fixedBtn.setAttribute('aria-pressed', state === 'fixed' ? 'true' : 'false');
  }

  if (brokenBtn) brokenBtn.addEventListener('click', () => render('broken'));
  if (fixedBtn) fixedBtn.addEventListener('click', () => render('fixed'));
  render(root.dataset.start || 'fixed');
}
