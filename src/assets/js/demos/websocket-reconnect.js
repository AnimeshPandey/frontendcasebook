import { wireToggleDemo } from './_demo-utils.js';

function fmtTime(ms) {
  return (ms / 1000).toFixed(2) + 's';
}

function setup(vp, backoff) {
  vp.innerHTML = `
    <p class="dk-fs-11 dk-faint dk-m-b10">
      ${backoff ? '✓ Exponential backoff + jitter' : '✗ Immediate retry, no delay'}
    </p>
    <button class="dk-btn dk-btn--primary dk-mb-10" id="cbk-ws-disconnect">Simulate disconnect</button>
    <button class="dk-btn dk-mb-10 dk-ml-8" id="cbk-ws-reset">Reset</button>
    <div class="dk-fs-12 dk-mono dk-faint dk-p-8-10 dk-bg-surface-2 dk-border dk-r-6 dk-min-h-110 dk-pre-line" id="cbk-ws-log">Click "Simulate disconnect" a few times.</div>
  `;

  const log = vp.querySelector('#cbk-ws-log');
  const lines = [];
  let attempt = 0;
  let startedAt = null;
  let timer = null;

  function push(line) {
    lines.push(line);
    if (log) log.textContent = lines.slice(-8).join('\n');
  }

  function delayFor(n) {
    if (!backoff) return 0;
    const cap = 8000;
    const exp = Math.min(cap, 500 * Math.pow(2, n));
    return Math.random() * exp; // full jitter: uniform between 0 and the exponential cap
  }

  function scheduleReconnect() {
    attempt++;
    const delay = delayFor(attempt - 1);
    const elapsed = startedAt ? Date.now() - startedAt : 0;
    push(`t=${fmtTime(elapsed)}  attempt ${attempt} scheduled, waiting ${fmtTime(delay)}…`);
    clearTimeout(timer);
    timer = setTimeout(() => {
      const now = Date.now() - startedAt;
      push(`t=${fmtTime(now)}  attempt ${attempt} fired`);
    }, delay);
  }

  vp.querySelector('#cbk-ws-disconnect').addEventListener('click', () => {
    if (!startedAt) startedAt = Date.now();
    push('(disconnected)');
    scheduleReconnect();
  });

  vp.querySelector('#cbk-ws-reset').addEventListener('click', () => {
    clearTimeout(timer);
    attempt = 0;
    startedAt = null;
    lines.length = 0;
    if (log) log.textContent = 'Click "Simulate disconnect" a few times.';
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
