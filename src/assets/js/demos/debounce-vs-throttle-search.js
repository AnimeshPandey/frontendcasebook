import { wireToggleDemo } from './_demo-utils.js';

const WAIT = 300;
const PHRASE = 'react hooks';
const TITLES = [
  'React hooks: rules and pitfalls', 'React hooks in class-heavy codebases', 'Reading the React hooks source',
  'React hook form vs Formik', 'Read-only inputs in React', 'Reactive forms in Angular', 'React Hook Form validation',
  'Real-time dashboards with React', 'Reach UI to Radix migration', 'React hooks testing recipes',
];

let teardown = null;

// Slow for lengths divisible by 3, so the stale-response race reproduces.
const latency = (q) => (q.length % 3 === 0 ? 650 : 180);

function fakeSearch(q, signal) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => resolve(TITLES.filter((s) => s.toLowerCase().includes(q.toLowerCase()))), latency(q));
    signal?.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')); });
  });
}

function throttleTimes(keys) {
  const out = [];
  let next = -Infinity;
  let pending = false;
  for (const t of keys) {
    while (pending && next <= t) { out.push(next); next += WAIT; pending = false; }
    if (t >= next) { out.push(t); next = t + WAIT; } else pending = true;
  }
  if (pending) out.push(next);
  return out;
}

function debounceTimes(keys) {
  return keys.filter((t, i) => i === keys.length - 1 || keys[i + 1] - t >= WAIT).map((t) => t + WAIT);
}

function lane(label, times, t0, span, color, active) {
  const dots = times.map((t) => `<span style="position:absolute;left:${((t - t0) / span) * 100}%;top:50%;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:${color};"></span>`).join('');
  return `<div style="display:grid;grid-template-columns:118px 1fr 28px;align-items:center;gap:8px;font-size:12px;margin:4px 0;${active ? 'font-weight:600;color:var(--casebook-ink);' : 'color:var(--casebook-ink-faint);'}">
    <span>${label}</span><span style="position:relative;height:14px;border-bottom:1px dashed var(--casebook-border);">${dots}</span><span style="text-align:right;">${times.length}</span></div>`;
}

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  let controller = null;
  teardown = () => { timers.forEach(clearTimeout); controller?.abort(); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

  vp.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
      <input id="cbk-dvt-q" type="search" autocomplete="off" aria-label="Search articles" placeholder="Search articles"
        style="flex:1 1 200px;padding:9px 12px;border:1px solid var(--casebook-border);border-radius:8px;font-size:14px;background:var(--casebook-bg);color:var(--casebook-ink);">
      <button type="button" id="cbk-dvt-auto" class="case-demo__btn">Type it for me</button>
    </div>
    <p id="cbk-dvt-stats" style="margin:0 0 8px;font-size:12.5px;font-family:var(--casebook-mono,monospace);color:var(--casebook-ink-muted);"></p>
    <p id="cbk-dvt-for" style="margin:0 0 4px;font-size:13px;font-weight:600;"></p>
    <ul id="cbk-dvt-results" style="margin:0 0 12px;padding-left:18px;font-size:13px;min-height:44px;color:var(--casebook-ink-muted);"></ul>
    <div id="cbk-dvt-timeline" aria-hidden="true"></div>`;

  const input = vp.querySelector('#cbk-dvt-q');
  const stats = vp.querySelector('#cbk-dvt-stats');
  const forLine = vp.querySelector('#cbk-dvt-for');
  const list = vp.querySelector('#cbk-dvt-results');
  const timeline = vp.querySelector('#cbk-dvt-timeline');
  const s = { keys: 0, sent: 0, aborted: 0, stale: 0 };
  let keyTimes = [];
  let debounceId = null;
  let shownFor = '';

  const renderStats = () => {
    stats.textContent = `keystrokes ${s.keys} · requests ${s.sent}` + (mode === 'broken' ? ` · stale results shown ${s.stale}` : ` · aborted ${s.aborted}`);
    const stale = shownFor && shownFor !== input.value;
    forLine.textContent = shownFor ? `Results for "${shownFor}"${stale ? `, but the box says "${input.value}"` : ''}` : '';
    forLine.style.color = stale ? 'var(--casebook-critical)' : 'var(--casebook-ink)';
  };

  const renderTimeline = () => {
    if (!keyTimes.length) { timeline.innerHTML = ''; return; }
    const t0 = keyTimes[0];
    const deb = debounceTimes(keyTimes);
    const thr = throttleTimes(keyTimes);
    const span = Math.max(...deb, ...thr, keyTimes.at(-1)) - t0 + 120;
    timeline.innerHTML = `<p style="margin:0 0 4px;font-size:11.5px;color:var(--casebook-ink-faint);">Last burst: when each strategy fires (dots) for the same keystrokes</p>` +
      lane('Every keystroke', keyTimes, t0, span, 'var(--broken)', mode === 'broken') +
      lane(`Throttle ${WAIT}ms`, thr, t0, span, 'var(--casebook-ink-faint)', false) +
      lane(`Debounce ${WAIT}ms`, deb, t0, span, 'var(--casebook-accent)', mode === 'fixed');
  };

  const show = (q, rows) => {
    if (mode === 'broken' && q !== input.value) s.stale++;
    shownFor = q;
    list.innerHTML = rows.length ? rows.map((r) => `<li>${r}</li>`).join('') : '<li>No matches</li>';
    renderStats();
  };

  const search = (q) => {
    s.sent++;
    if (mode === 'fixed') {
      if (controller) { controller.abort(); s.aborted++; }
      controller = new AbortController();
      fakeSearch(q, controller.signal).then((rows) => show(q, rows)).catch((e) => { if (e.name !== 'AbortError') throw e; });
    } else {
      fakeSearch(q).then((rows) => show(q, rows));
    }
    renderStats();
  };

  const onInput = () => {
    const now = performance.now();
    if (keyTimes.length && now - keyTimes.at(-1) > 1500) keyTimes = [];
    keyTimes.push(now);
    s.keys++;
    const q = input.value.trim();
    if (!q) {
      clearTimeout(debounceId);
      controller?.abort();
      shownFor = '';
      list.innerHTML = '';
    } else if (mode === 'broken') {
      search(q);
    } else {
      clearTimeout(debounceId);
      debounceId = later(() => search(q), WAIT);
    }
    renderStats();
    renderTimeline();
  };

  input.addEventListener('input', onInput);
  vp.querySelector('#cbk-dvt-auto').addEventListener('click', () => {
    input.value = '';
    Object.assign(s, { keys: 0, sent: 0, aborted: 0, stale: 0 });
    keyTimes = [];
    shownFor = '';
    list.innerHTML = '';
    [...PHRASE].forEach((_, i) => later(() => { input.value = PHRASE.slice(0, i + 1); onInput(); }, 80 * (i + 1)));
  });
  renderStats();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
