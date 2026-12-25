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
  const dots = times.map((t) => `<span class="dk-absolute dk-top-50pct dk-w-8 dk-h-8 dk-m-4-0-0-4 dk-r-full" style="left:${((t - t0) / span) * 100}%;background:${color};"></span>`).join('');
  return `<div class="dk-grid dk-cols-118-1fr-28 dk-items-center dk-gap-8 dk-fs-12 dk-m-y4" style="${active ? 'font-weight:600;color:var(--casebook-ink);' : 'color:var(--casebook-ink-faint);'};">
    <span>${label}</span><span class="dk-relative dk-h-14 dk-border-bottom-1-dashed-border">${dots}</span><span class="dk-text-right">${times.length}</span></div>`;
}

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  let controller = null;
  teardown = () => { timers.forEach(clearTimeout); controller?.abort(); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

  vp.innerHTML = `
    <div class="dk-flex dk-gap-8 dk-wrap dk-mb-10">
      <input class="dk-flex-1-1-200 dk-p-9-12 dk-border dk-r-8 dk-fs-14 dk-bg dk-ink" id="cbk-dvt-q" type="search" autocomplete="off" aria-label="Search articles" placeholder="Search articles"
       >
      <button type="button" id="cbk-dvt-auto" class="case-demo__btn">Type it for me</button>
    </div>
    <p class="dk-m-b8 dk-fs-12-5 dk-mono dk-muted" id="cbk-dvt-stats"></p>
    <p class="dk-m-b4 dk-fs-13 dk-fw-600" id="cbk-dvt-for"></p>
    <ul class="dk-m-b12 dk-pl-18 dk-fs-13 dk-min-h-44 dk-muted" id="cbk-dvt-results"></ul>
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
    forLine.style.color = stale ? 'var(--casebook-critical)' : 'var(--casebook-ink)'; if (stale) forLine.dataset.mark = 'bad'; else delete forLine.dataset.mark;
  };

  const renderTimeline = () => {
    if (!keyTimes.length) { timeline.innerHTML = ''; return; }
    const t0 = keyTimes[0];
    const deb = debounceTimes(keyTimes);
    const thr = throttleTimes(keyTimes);
    const span = Math.max(...deb, ...thr, keyTimes.at(-1)) - t0 + 120;
    timeline.innerHTML = `<p class="dk-m-b4 dk-fs-11-5 dk-faint">Last burst: when each strategy fires (dots) for the same keystrokes</p>` +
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
