import { wireToggleDemo } from './_demo-utils.js';

const WORK_MS = 200;
const GESTURE_GAP = 250;
const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const STORIES = ['Harbour bridge reopens', 'Rail strike called off', 'New library wing opens', 'Heatwave warning lifted', 'City budget passes', 'Ferry fares to rise', 'Stadium vote delayed', 'Night market returns', 'School meals expanded', 'Tram line extension', 'Museum free on Sundays', 'Cycle lanes approved'];

let teardown = null;

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* simulated slow phone */ } };

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const passive = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:6px 14px;align-items:baseline;margin-bottom:8px;${MONO}color:var(--casebook-ink-muted);">
      <span>feed.addEventListener('wheel', track, { passive: ${passive} })</span>
    </div>
    <div data-feed tabindex="0" aria-label="Story feed" style="height:280px;overflow:auto;overscroll-behavior:contain;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface);color:var(--casebook-ink);font:13.5px/1.4 system-ui,sans-serif;">
      ${Array.from({ length: 36 }, (_, i) => `
        <div style="display:flex;gap:10px;align-items:center;padding:10px 12px;border-bottom:1px solid var(--casebook-border);">
          <div aria-hidden="true" style="flex:0 0 48px;height:36px;border-radius:6px;background:hsl(${(i * 47) % 360} 35% 78%);"></div>
          <div><div style="font-weight:600;">${STORIES[i % STORIES.length]}</div><div style="font-size:12px;color:var(--casebook-ink-muted);">Story ${i + 1} · ${2 + (i % 7)} min read</div></div>
        </div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px;">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="font-size:12px;color:var(--casebook-ink-muted);">Scrolls started</div><div data-starts style="font-size:20px;font-weight:700;color:var(--casebook-ink);">0</div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="font-size:12px;color:var(--casebook-ink-muted);">Scroll waited for the listener</div><div data-waits style="font-size:20px;font-weight:700;">0</div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="font-size:12px;color:var(--casebook-ink-muted);">Main thread busy in the listener</div><div data-busy style="font-size:20px;font-weight:700;color:var(--casebook-ink);">0 ms</div></div>
    </div>
    <p data-note role="status" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);">Scroll the feed with a wheel, trackpad or finger.</p>`;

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
    out.waits.style.color = waits ? BAD : OK;
    out.busy.textContent = `${starts * WORK_MS} ms`;
    out.note.textContent = passive
      ? `The listener still ran for ${WORK_MS} ms each time, but the browser scrolled without waiting for it.`
      : `Each scroll start waited about ${WORK_MS} ms for a listener that never cancels anything.`;
  };

  out.waits.style.color = OK;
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
