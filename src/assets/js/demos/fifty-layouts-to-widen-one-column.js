import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ROWS = 50;
export const FRAMES = 30;
export const BUDGET_MS = 16.7;
// The book's cost model (chapter 04): a 5,000-element page at 2 microseconds an element.
export const PAGE_NODES = 5000;
export const ROW_NODES = 25;
export const NODE_MS = 0.002;

export function frameLayout(rows, kind) {
  const forced = { interleaved: rows, readFirst: rows - 1, contained: rows, batched: 1, observer: 0 }[kind];
  // With no forced layout, the frame still pays for its normal one.
  const nodes = kind === 'contained' ? rows * ROW_NODES : Math.max(forced, 1) * PAGE_NODES;
  return { forced, nodes, ms: Math.round(nodes * NODE_MS * 10) / 10 };
}

// Counts each size read that comes after a style write: the browser has to lay out to answer it.
export function tracker() {
  let dirty = false;
  const t = {
    writes: 0, reads: 0, forced: 0,
    write(fn) { t.writes++; dirty = true; fn(); },
    read(fn) { t.reads++; if (dirty) { t.forced++; dirty = false; } return fn(); },
  };
  return t;
}

export function interleaved(rows, width, t, readFirst = false) {
  let top = 0;
  for (const row of rows) {
    const before = readFirst ? t.read(() => row.offsetHeight) : 0;
    t.write(() => { row.style.width = width; row.style.top = `${top}px`; });
    top += readFirst ? before : t.read(() => row.offsetHeight);
  }
  return top;
}

export function place(rows, heights, t) {
  let top = 0;
  rows.forEach((row, i) => { t.write(() => { row.style.top = `${top}px`; }); top += heights[i]; });
  return top;
}

export function batched(rows, width, t) {
  for (const row of rows) t.write(() => { row.style.width = width; });
  return place(rows, rows.map((row) => t.read(() => row.offsetHeight)), t);
}

export function writesOnly(rows, width, t) {
  for (const row of rows) t.write(() => { row.style.width = width; });
}

export function frame(kind, rows, width, t) {
  if (kind === 'observer') return writesOnly(rows, width, t);
  if (kind === 'batched') return batched(rows, width, t);
  return interleaved(rows, width, t, kind === 'readFirst');
}

export function drag(kind, frames = FRAMES, rows = ROWS) {
  const fake = Array.from({ length: rows }, () => ({ style: {}, offsetHeight: 40 }));
  let forced = 0;
  for (let f = 0; f < frames; f++) {
    const t = tracker();
    frame(kind, fake, `${55 + f}%`, t);
    forced += t.forced;
  }
  return { forced, perFrame: forced / frames };
}

const TICKETS = [
  'Refund not received after 14 days',
  'Login loop on the mobile app when I switch between my two accounts',
  'Invoice PDF shows the old VAT number',
  'Cannot change the delivery address once the order is packed',
  'CSV export drops the last column when a note contains a comma',
  'Password reset email never arrives',
  'Dark mode makes the chart labels unreadable on the weekly report',
  'Two charges for one order',
];
const n = (x) => x.toLocaleString('en-US');
const of = (x, one, many) => `${n(x)} ${x === 1 ? one : many}`;
const ms = (x) => (x < 0.1 ? 'under 0.1' : x.toFixed(1));
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
let observer = null;

const HOW = {
  interleaved: 'sets one row\'s width, reads that row\'s height, then moves on to the next row.',
  readFirst: 'reads one row\'s height, sets that row\'s width, then moves on to the next row.',
  batched: `sets all ${ROWS} widths first, then reads all ${ROWS} heights.`,
  observer: `only sets the ${ROWS} widths. A ResizeObserver reports the new heights after the browser's own layout.`,
};

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A support desk's ticket grid shows ${ROWS} rows, each placed at the height of the rows above it. Dragging the Subject column's edge changes every row's width, and long subjects wrap onto more lines. In each frame of the drag, the grid <span data-how></span></p>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-option> <span class="dk-flex-1 dk-min-w-0">${fixed
      ? 'Take the heights from a ResizeObserver instead'
      : 'Read each row\'s height before setting its width'}</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Drag the Subject column', 'data-run', true)}</div>
    <div class="dk-relative dk-overflow-y-auto dk-border dk-r-8 dk-mt-10" data-grid tabindex="0" role="region" aria-label="The ticket grid's ${ROWS} rows"></div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const grid = vp.querySelector('[data-grid]');
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const option = vp.querySelector('[data-option]');
  const run = vp.querySelector('[data-run]');
  const kindNow = () => (fixed ? (option.checked ? 'observer' : 'batched') : option.checked ? 'readFirst' : 'interleaved');
  const describe = () => { vp.querySelector('[data-how]').textContent = HOW[kindNow()]; };
  const rows = Array.from({ length: ROWS }, (_, i) => {
    const row = document.createElement('div');
    row.className = 'dk-absolute dk-p-4-6 dk-border-b dk-border-box dk-fs-12 dk-lh-15 dk-break dk-bg';
    row.textContent = `#${1040 + i} ${TICKETS[(i * 3) % TICKETS.length]}`;
    row.style.width = '55%';
    grid.append(row);
    return row;
  });
  const heights = new Map();
  const seen = { callbacks: 0, sizes: 0 };
  let wide = false;
  const settle = () => {
    const h = rows.map((r) => r.offsetHeight);
    place(rows, h, tracker());
    grid.style.height = `${h.slice(0, 5).reduce((a, b) => a + b, 0)}px`;
  };
  const connect = () => {
    observer?.disconnect();
    observer = null;
    if (kindNow() !== 'observer') return;
    observer = new ResizeObserver((entries) => {
      seen.callbacks++;
      seen.sizes += entries.length;
      for (const e of entries) heights.set(e.target, e.borderBoxSize[0].blockSize);
      place(rows, rows.map((r) => heights.get(r) ?? 0), tracker());
    });
    rows.forEach((r) => observer.observe(r));
  };
  settle();
  connect();
  describe();

  const report = (frames, forced, times) => {
    const kind = kindNow();
    const ro = kind === 'observer';
    const readFirst = kind === 'readFirst';
    const model = frameLayout(ROWS, kind);
    const per = Math.round(forced / frames);
    const tone = per > 1 ? 'bad' : 'ok';
    out.innerHTML = `${status(`${of(forced, 'forced layout', 'forced layouts')} in ${of(frames, 'frame', 'frames')} of the drag${frames === 1 ? '' : `, ${per} in each frame`}.`, tone)} ${ro
      ? 'The drag code only wrote widths and read nothing. The observer handed over the new heights after the browser\'s own layout.'
      : readFirst
        ? 'Reading first saved only the first row: every later read still came straight after the previous row\'s write, and each height was one step out of date.'
        : fixed
          ? `The first height read paid for one layout of all ${ROWS} new widths, and the other ${ROWS - 1} reads used it.`
          : 'Every height read came straight after a width write, so the browser laid out again to answer it.'}`;
    detail.innerHTML = `
      <ul class="dk-list-none dk-m-t8 dk-p-0">
        <li class="dk-p-4-0 dk-border-t">In the book's model of a page with ${n(PAGE_NODES)} elements: ${of(model.forced, 'forced layout', 'forced layouts')} and ${model.ms} ms of layout for each frame, against a budget of ${BUDGET_MS} ms.</li>
        ${ro ? `<li class="dk-p-4-0 dk-border-t">The observer called back ${seen.callbacks === 1 ? 'once' : `${n(seen.callbacks)} times`} with ${of(seen.sizes, 'new size', 'new sizes')}. Its callback moves the rows, and the browser lays out once more for those moves before it paints.</li>` : ''}
        <li class="dk-p-4-0 dk-border-t dk-border-b">This browser, this run: the drag code took ${times.length === 1 ? '' : 'a median of '}${ms(median(times))} ms ${times.length === 1 ? 'for the frame' : 'a frame'} on the demo's own ${ROWS} rows${ro ? ', and the browser\'s own layout came after that' : ''}.</li>
      </ul>`;
    run.removeAttribute('aria-disabled');
    option.disabled = false;
  };

  const go = () => {
    if (run.getAttribute('aria-disabled')) return;
    run.setAttribute('aria-disabled', 'true');
    option.disabled = true;
    seen.callbacks = 0;
    seen.sizes = 0;
    const kind = kindNow();
    const frames = PRM ? 1 : FRAMES;
    const from = wide ? 100 : 55;
    const to = wide ? 55 : 100;
    wide = !wide;
    let f = 0;
    let forced = 0;
    const times = [];
    const step = () => {
      const w = `${from + ((to - from) * (f + 1)) / frames}%`;
      const t = tracker();
      const t0 = performance.now();
      frame(kind, rows, w, t);
      times.push(performance.now() - t0);
      forced += t.forced;
      f++;
      if (f < frames) requestAnimationFrame(step);
      else requestAnimationFrame(() => requestAnimationFrame(() => report(frames, forced, times)));
    };
    requestAnimationFrame(step);
  };
  run.addEventListener('click', go);
  option.addEventListener('change', () => {
    out.textContent = '';
    detail.innerHTML = '';
    settle();
    connect();
    describe();
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
