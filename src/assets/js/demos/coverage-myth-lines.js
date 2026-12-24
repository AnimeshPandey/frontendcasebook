/**
 * demos/coverage-myth-lines.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": simulates (entirely client-side, no real test runner)
 * a payment retry under a lost-response network condition, comparing a
 * retry with no idempotency key against one with an idempotency key.
 * Both modes report the identical 100%-coverage, all-green suite header
 * on purpose — that's the point the demo makes.
 */
import { wireToggleDemo } from './_demo-utils.js';

const SUITE_HEADER = `
  <div class="dk-border dk-r-8 dk-p-10-12 dk-mb-10 dk-fs-12 dk-bg-surface-2">
    <strong>Test suite:</strong> 4/4 passing &nbsp;·&nbsp; <strong>Line coverage:</strong> 100% &nbsp;·&nbsp; <strong>Branch coverage:</strong> 100%
    <div class="dk-faint dk-mt-4">(identical in both modes below. That's the whole point)</div>
  </div>
`;

function setupBroken(vp) {
  vp.innerHTML = `
    ${SUITE_HEADER}
    <div class="dk-fs-11 dk-faint dk-m-b10">✗ Retry sends the same request again, no idempotency key</div>
    <button class="dk-btn dk-btn--primary dk-mb-10" id="cbk-cov-run">Simulate lost response</button>
    <button class="dk-btn dk-mb-10 dk-ml-8" id="cbk-cov-reset">Reset</button>
    <div class="dk-fs-11-5 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-140 dk-pre-line" id="cbk-cov-log">Click "Simulate lost response" to run the scenario.</div>
  `;
  const log = vp.querySelector('#cbk-cov-log');
  const lines = [];
  const push = (l) => { lines.push(l); log.textContent = lines.join('\n'); };

  vp.querySelector('#cbk-cov-run').addEventListener('click', () => {
    lines.length = 0;
    push('[client] POST /charge  orderId=order-42  amount=$129.00');
    push('[server] charge created: ch_001, orderId=order-42');
    push('[network] ...response lost in transit (timeout)...');
    push('[client] no response within 3s: retrying');
    push('[client] POST /charge  orderId=order-42  amount=$129.00  (retry, no idempotency key)');
    push('[server] charge created: ch_002, orderId=order-42, indistinguishable from a new charge');
    push('RESULT: ✗ customer charged twice ($258.00 total)');
    push('Test suite for this exact code: still 4/4 passing, still 100% coverage.');
  });
  vp.querySelector('#cbk-cov-reset').addEventListener('click', () => {
    lines.length = 0;
    log.textContent = 'Click "Simulate lost response" to run the scenario.';
  });
}

function setupFixed(vp) {
  vp.innerHTML = `
    ${SUITE_HEADER}
    <div class="dk-fs-11 dk-faint dk-m-b10">✓ Retry sends the same idempotency key as the original attempt</div>
    <button class="dk-btn dk-btn--primary dk-mb-10" id="cbk-cov-run">Simulate lost response</button>
    <button class="dk-btn dk-mb-10 dk-ml-8" id="cbk-cov-reset">Reset</button>
    <div class="dk-fs-11-5 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-140 dk-pre-line" id="cbk-cov-log">Click "Simulate lost response" to run the scenario.</div>
  `;
  const log = vp.querySelector('#cbk-cov-log');
  const lines = [];
  const push = (l) => { lines.push(l); log.textContent = lines.join('\n'); };

  vp.querySelector('#cbk-cov-run').addEventListener('click', () => {
    lines.length = 0;
    push('[client] POST /charge  orderId=order-42  amount=$129.00  Idempotency-Key: idem-a1b2c3');
    push('[server] charge created: ch_001, orderId=order-42');
    push('[network] ...response lost in transit (timeout)...');
    push('[client] no response within 3s: retrying');
    push('[client] POST /charge  orderId=order-42  amount=$129.00  Idempotency-Key: idem-a1b2c3  (retry, same key)');
    push('[server] Idempotency-Key idem-a1b2c3 already used: returning original result ch_001, no new charge');
    push('RESULT: ✓ customer charged once ($129.00 total)');
    push('Test suite for this exact code: also 4/4 passing, also 100% coverage.');
  });
  vp.querySelector('#cbk-cov-reset').addEventListener('click', () => {
    lines.length = 0;
    log.textContent = 'Click "Simulate lost response" to run the scenario.';
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setupBroken(vp),
    renderFixed: (vp) => setupFixed(vp),
  });
}
