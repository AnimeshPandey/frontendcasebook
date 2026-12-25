import { wireToggleDemo } from './_demo-utils.js';

const WORK_MS = 200;
const GESTURE_GAP = 250;
const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const STORIES = ['Harbour bridge reopens', 'Rail strike called off', 'New library wing opens', 'Heatwave warning lifted', 'City budget passes', 'Ferry fares to rise', 'Stadium vote delayed', 'Night market returns', 'School meals expanded', 'Tram line extension', 'Museum free on Sundays', 'Cycle lanes approved'];

let teardown = null;

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* simulated slow phone */ } };

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const passive = mode === 'fixed';

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-6-14 dk-items-baseline dk-mb-8 dk-mono dk-fs-12 dk-muted">
      <span>feed.addEventListener('wheel', track, { passive: ${passive} })</span>
    </div>
    <div class="dk-h-280 dk-overflow-auto dk-overscroll-contain dk-border dk-r-10 dk-bg-surface dk-ink dk-font-13-5-1-4-system-ui-sans-serif" data-feed tabindex="0" aria-label="Story feed">
      ${Array.from({ length: 36 }, (_, i) => `
        <div class="dk-flex dk-gap-10 dk-items-center dk-p-10-12 dk-border-b">
          <div class="dk-flex-0-0-48 dk-h-36 dk-r-6" aria-hidden="true" style="background:hsl(${(i * 47) % 360} 35% 78%);"></div>
          <div><div class="dk-fw-600">${STORIES[i % STORIES.length]}</div><div class="dk-fs-12 dk-muted">Story ${i + 1} · ${2 + (i % 7)} min read</div></div>
        </div>`).join('')}
    </div>
    <div class="dk-grid dk-cols-150 dk-gap-8 dk-mt-10">
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-fs-12 dk-muted">Scrolls started</div><div class="dk-fs-20 dk-fw-700 dk-ink" data-starts>0</div></div>
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-fs-12 dk-muted">Scroll waited for the listener</div><div class="dk-fs-20 dk-fw-700" data-waits>0</div></div>
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-fs-12 dk-muted">Main thread busy in the listener</div><div class="dk-fs-20 dk-fw-700 dk-ink" data-busy>0 ms</div></div>
    </div>
    <p class="dk-m-t10 dk-fs-13 dk-ink" data-note role="status">Scroll the feed with a wheel, trackpad or finger.</p>`;

  const feed = vp.querySelector('[data-feed]');
  const out = { starts: vp.querySelector('[data-starts]'), waits: vp.querySelector('[data-waits]'), busy: vp.querySelector('[data-busy]'), note: vp.querySelector('[data-note]') };
  let starts = 0;
  let waits = 0;
  let last = -Infinity;

  const track = (e) => {
    const now = performance.now();
    const isStart = e.type === 'touchstart' || (e.type === 'wheel' && now - last > GESTURE_GAP);
    last = now;
    if (!isStart) return;
    starts++;
    if (!passive && e.cancelable) waits++;
    busy(WORK_MS);
    out.starts.textContent = starts;
    out.waits.textContent = waits;
    out.waits.style.color = waits ? BAD : OK; out.waits.dataset.mark = waits ? 'bad' : 'ok';
    out.busy.textContent = `${starts * WORK_MS} ms`;
    out.note.textContent = passive
      ? `The listener still ran for ${WORK_MS} ms each time, but the browser scrolled without waiting for it.`
      : `Each scroll start waited about ${WORK_MS} ms for a listener that never cancels anything.`;
  };

  out.waits.style.color = OK; out.waits.dataset.mark = 'ok';
  for (const type of ['wheel', 'touchstart', 'touchmove']) {
    feed.addEventListener(type, track, { passive, signal: ac.signal });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
