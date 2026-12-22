import { wireToggleDemo, PRM } from './_demo-utils.js';

const WORK_MS = 250;
const CHUNK_MS = 10;
const HAS_YIELD = typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function';
const HAS_EVENT_TIMING = typeof PerformanceObserver !== 'undefined'
  && (PerformanceObserver.supportedEntryTypes || []).includes('event')
  && typeof PerformanceEventTiming !== 'undefined' && 'interactionId' in PerformanceEventTiming.prototype;
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

const busy = (ms) => { const end = performance.now() + ms; while (performance.now() < end) { /* simulated work */ } };
const yieldToMain = () => (HAS_YIELD ? scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
const afterNextPaint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const grade = (ms) => (ms <= 200 ? ['Good', 'var(--casebook-ok)'] : ms <= 500 ? ['Needs improvement', 'var(--casebook-warn)'] : ['Poor', 'var(--casebook-critical)']);

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let raf = 0;
  let observer = null;
  teardown = () => { ac.abort(); cancelAnimationFrame(raf); observer?.disconnect(); };

  vp.innerHTML = `
    <div style="padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <label style="display:flex;align-items:center;gap:8px;font-size:14px;color:var(--casebook-ink);cursor:pointer;width:max-content;max-width:100%;">
        <input type="checkbox" data-box style="width:18px;height:18px;"> In stock only
      </label>
      <p data-result style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink-muted);">Showing 5,000 products</p>
    </div>
    <div aria-hidden="true" style="position:relative;height:14px;margin:14px 0 4px;border-radius:7px;background:var(--casebook-surface-2);overflow:hidden;">
      <span data-dot style="position:absolute;top:2px;left:0;width:10px;height:10px;border-radius:50%;background:var(--casebook-accent);"></span>
    </div>
    <p data-frames style="margin:0;${MONO}color:var(--casebook-ink-muted);"></p>
    <div data-readout aria-live="polite" style="margin-top:12px;font-size:13px;color:var(--casebook-ink);"></div>
    <p style="margin:10px 0 0;font-size:12px;color:var(--casebook-ink-faint);">
      ${mode === 'fixed' ? `Yields with ${HAS_YIELD ? 'scheduler.yield()' : 'setTimeout(0): this browser has no scheduler.yield()'}. ` : ''}${HAS_EVENT_TIMING ? 'Timings from the Event Timing API, rounded to 8 ms.' : 'Timings approximated with requestAnimationFrame: this browser has no Event Timing interactionId.'}
    </p>`;

  const box = vp.querySelector('[data-box]');
  const result = vp.querySelector('[data-result]');
  const dot = vp.querySelector('[data-dot]');
  const track = dot.parentElement;
  const frames = vp.querySelector('[data-frames]');
  const readout = vp.querySelector('[data-readout]');

  let last = performance.now();
  let worstGap = 0;
  const stamps = [];
  const tick = (now) => {
    const gap = now - last;
    last = now;
    if (gap > worstGap && gap < 2000 && stamps.length > 2) worstGap = gap;
    stamps.push(now);
    while (stamps[0] < now - 1000) stamps.shift();
    if (!PRM) dot.style.transform = `translateX(${((now / 4) % Math.max(1, track.clientWidth - 10))}px)`;
    frames.textContent = `frames in the last second: ${stamps.length} · longest gap between frames: ${Math.round(worstGap)} ms`;
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  const timings = [];
  let worst = 0;
  const show = (t) => {
    timings.unshift(t);
    timings.length = Math.min(timings.length, 3);
    worst = Math.max(worst, t.total);
    const [label, color] = grade(worst);
    readout.innerHTML = `
      <p style="margin:0 0 6px;">Worst interaction so far: <strong>${worst} ms</strong> <span style="padding:1px 8px;border-radius:99px;font-size:12px;color:var(--casebook-bg);background:${color};">${label}</span></p>
      <ol style="list-style:none;margin:0;padding:0;${MONO}color:var(--casebook-ink-muted);">
        ${timings.map((x) => `<li style="padding:2px 0;">${x.total} ms${x.parts ? ` = input delay ${x.parts[0]} + processing ${x.parts[1]} + presentation ${x.parts[2]}` : ' (approx.)'}</li>`).join('')}
      </ol>`;
  };

  if (HAS_EVENT_TIMING) {
    const byId = new Map();
    let flush = 0;
    observer = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId || !vp.contains(e.target)) continue;
        const prev = byId.get(e.interactionId);
        byId.set(e.interactionId, prev ? {
          startTime: Math.min(prev.startTime, e.startTime),
          end: Math.max(prev.end, e.startTime + e.duration),
          processingStart: Math.min(prev.processingStart, e.processingStart),
          processingEnd: Math.max(prev.processingEnd, e.processingEnd),
        } : { startTime: e.startTime, end: e.startTime + e.duration, processingStart: e.processingStart, processingEnd: e.processingEnd });
      }
      clearTimeout(flush);
      flush = setTimeout(() => {
        byId.forEach((e) => {
          const total = Math.round(e.end - e.startTime);
          const input = Math.round(e.processingStart - e.startTime);
          const processing = Math.round(e.processingEnd - e.processingStart);
          show({ total, parts: [input, processing, Math.max(0, total - input - processing)] });
        });
        byId.clear();
      }, 100);
    });
    observer.observe({ type: 'event', durationThreshold: 16 });
  } else {
    box.addEventListener('click', (e) => {
      const t0 = e.timeStamp;
      requestAnimationFrame(() => setTimeout(() => show({ total: Math.round(performance.now() - t0) }), 0));
    }, { capture: true, signal: ac.signal });
  }

  const finish = (checked) => {
    result.textContent = checked ? 'Showing 2,314 of 5,000 products' : 'Showing 5,000 products';
  };

  let run = 0;
  box.addEventListener('click', async () => {
    const checked = box.checked;
    if (mode === 'broken') {
      busy(WORK_MS);
      finish(checked);
      return;
    }
    const token = ++run;
    result.textContent = 'Updating…';
    await afterNextPaint();
    for (let done = 0; done < WORK_MS; done += CHUNK_MS) {
      if (token !== run || ac.signal.aborted) return;
      busy(CHUNK_MS);
      await yieldToMain();
    }
    if (token === run && !ac.signal.aborted) finish(checked);
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
