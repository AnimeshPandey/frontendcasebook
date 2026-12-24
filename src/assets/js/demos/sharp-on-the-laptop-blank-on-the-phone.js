import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Chapter 38's scroll model, line for line, so the numbers match the book's table.
export const VIEW = { w: 800, h: 600, cellW: 80, cellH: 24, rows: 1000 };
export const TILE = 256;
export const TILE_CAP = 48;
export const FRAMES = 3600;
export const SEED = 38;
export const DPRS = [1, 2, 3];
// Chromium's IsValidImageSize: a canvas bitmap over either limit is not painted.
export const CHROMIUM = { side: 65535, area: 32768 * 8192 };

export function mulberry32(seed = 42) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export function flings(rng, frames) {
  const out = [];
  let v = 0;
  for (let f = 0; f < frames; f++) {
    if (Math.abs(v) < 50) v = rng.next() < 0.02 ? (rng.next() < 0.7 ? 1 : -1) * (500 + rng.next() * 3500) : 0;
    out.push(Math.round(v / 60));
    v *= 0.95;
  }
  return out;
}

const rowsIn = (top, bottom) => Math.floor((bottom - 1) / VIEW.cellH) - Math.floor(top / VIEW.cellH) + 1;
const colsIn = (left, right) => Math.floor((right - 1) / VIEW.cellW) - Math.floor(left / VIEW.cellW) + 1;
export const COLS = colsIn(0, VIEW.w);
export const GRID_H = VIEW.rows * VIEW.cellH;

export function backingStore(cssW, cssH, dpr) {
  const w = Math.floor(cssW * dpr);
  const h = Math.floor(cssH * dpr);
  return { w, h, mib: (w * h * 4) / 2 ** 20, fits: w <= CHROMIUM.side && h <= CHROMIUM.side && w * h <= CHROMIUM.area };
}

// 'whole' is this case's addition: one canvas as tall as the grid, drawn once, moved by the page's scroll.
export const PAINTS = [
  { how: 'one canvas as tall as the grid', kind: 'whole' },
  { how: 'redraw every visible cell', kind: 'full' },
  { how: 'copy the canvas, draw the exposed strip', kind: 'blit' },
  { how: `cached ${TILE} px tiles, up to ${TILE_CAP}`, kind: 'tiles' },
];
export const paint = (kind) => PAINTS.find((p) => p.kind === kind);

export function scrollRun(dys, p, dpr = 2) {
  const maxY = GRID_H - VIEW.h;
  const cache = new Map();
  const draws = [];
  let y = 0;
  for (const raw of dys) {
    const next = Math.min(maxY, Math.max(0, y + raw));
    const dy = next - y;
    y = next;
    if (dy === 0) continue;
    if (p.kind === 'whole') draws.push(0);
    else if (p.kind === 'full' || (p.kind === 'blit' && Math.abs(dy) >= VIEW.h)) draws.push(rowsIn(y, y + VIEW.h) * COLS);
    else if (p.kind === 'blit') draws.push(1 + (dy > 0 ? rowsIn(y + VIEW.h - dy, y + VIEW.h) : rowsIn(y, y - dy)) * COLS);
    else {
      let n = 0;
      for (let ty = Math.floor(y / TILE); ty <= Math.floor((y + VIEW.h - 1) / TILE); ty++) {
        for (let tx = 0; tx * TILE < VIEW.w; tx++) {
          const key = ty * 1000 + tx;
          n++;
          if (cache.has(key)) cache.delete(key);
          else n += rowsIn(ty * TILE, ty * TILE + TILE) * colsIn(tx * TILE, tx * TILE + TILE);
          cache.set(key, true);
          if (cache.size > TILE_CAP) cache.delete(cache.keys().next().value);
        }
      }
      draws.push(n);
    }
  }
  const sorted = [...draws].sort((a, b) => a - b);
  const store = p.kind === 'whole' ? backingStore(VIEW.w, GRID_H, dpr) : backingStore(VIEW.w, VIEW.h, dpr);
  const memMB = p.kind === 'tiles' ? (Math.min(TILE_CAP, cache.size) * TILE * TILE * 4 * dpr * dpr) / 2 ** 20 : store.mib;
  return {
    frames: draws.length,
    loadDraws: p.kind === 'whole' ? VIEW.rows * COLS : rowsIn(0, VIEW.h) * COLS,
    meanDraws: Math.round(draws.reduce((a, b) => a + b, 0) / draws.length),
    p95Draws: sorted[Math.floor(sorted.length * 0.95)],
    maxDraws: sorted[sorted.length - 1],
    memMB: Math.round(memMB * 10) / 10,
    store,
  };
}

export function minute(dpr = 2) {
  const dys = flings(mulberry32(SEED), FRAMES);
  return Object.fromEntries(PAINTS.map((p) => [p.kind, scrollRun(dys, p, dpr)]));
}

const n = (x) => x.toLocaleString('en-US');
export const mib = (x) => (x >= 100 ? n(Math.round(x)) : String(Math.round(x * 10) / 10));
const dim = (s) => `${n(s.w)} × ${n(s.h)}`;

export function summary(mode, dpr, r) {
  const t = r.whole;
  const b = r.blit;
  if (mode === 'broken') {
    const head = t.store.fits
      ? status(`${dim(t.store)} pixels: ${mib(t.memMB)} MiB for one canvas.`, dpr >= 2 ? 'bad' : 'warn')
      : status(`${dim(t.store)} pixels: taller than the ${n(CHROMIUM.side)} pixels a side that Chromium allows, so Chrome draws no grid at all.`, 'bad');
    return `${head} All ${n(VIEW.rows)} rows are drawn once, ${n(t.loadDraws)} cells, and the ${n(t.frames)} frames that moved drew nothing. ${t.store.fits ? '' : `It would have held ${mib(t.memMB)} MiB. `}A screen-sized canvas at this ratio holds ${mib(b.memMB)} MiB, and the tall one needs ${Math.round(t.store.mib / b.store.mib)} times as much.`;
  }
  return `${status(`${dim(b.store)} pixels: ${mib(b.memMB)} MiB, whatever the number of rows.`, 'ok')} In the ${n(b.frames)} frames that moved, the copy and the new strip cost ${b.meanDraws} draws on average, ${b.p95Draws} at the 95th percentile and ${b.maxDraws} at worst. Redrawing every visible cell would cost about ${r.full.meanDraws} a frame. Tiles of ${TILE} px: ${r.tiles.meanDraws} on average, ${n(r.tiles.maxDraws)} at worst, ${mib(r.tiles.memMB)} MiB.`;
}

function tokens(el) {
  const cs = getComputedStyle(el);
  const v = (k) => cs.getPropertyValue(`--casebook-${k}`).trim();
  return { ink: v('ink'), muted: v('border-2') || v('ink-muted'), ok: v('ok'), bad: v('critical'), warn: v('warn'), track: v('surface-2') };
}

const BAR = 14;
const CSS_H = 2 * BAR + 22;

export function bars(mode, dpr, maxH) {
  const tall = backingStore(VIEW.w, GRID_H, dpr);
  const screen = backingStore(VIEW.w, VIEW.h, dpr);
  const tone = mode === 'broken' ? (tall.fits ? (dpr >= 2 ? 'bad' : 'warn') : 'bad') : 'ok';
  return [
    { label: 'tall', len: tall.h / maxH, tone: mode === 'broken' ? tone : 'muted' },
    { label: 'screen', len: screen.h / maxH, tone: mode === 'fixed' ? tone : 'muted' },
    { label: 'limit', len: CHROMIUM.side / maxH },
  ];
}

function draw(canvas, mode, dpr, maxH) {
  const own = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
  const cssW = canvas.clientWidth || 300;
  canvas.style.height = `${CSS_H}px`;
  canvas.width = Math.floor(cssW * own);
  canvas.height = Math.floor(CSS_H * own);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(own, 0, 0, own, 0, 0);
  const t = tokens(canvas);
  const [tall, screen, limit] = bars(mode, dpr, maxH);
  [tall, screen].forEach((b, i) => {
    const y = 6 + i * (BAR + 10);
    ctx.fillStyle = t.track;
    ctx.fillRect(0, y, cssW, BAR);
    ctx.fillStyle = t[b.tone] || t.muted;
    ctx.fillRect(0, y, Math.max(2, b.len * cssW), BAR);
  });
  const x = Math.round(limit.len * cssW) + 0.5;
  ctx.strokeStyle = t.ink;
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, CSS_H);
  ctx.stroke();
}

const state = { dpr: 2, ran: false, observer: null, redraw: null };

function setup(vp, mode) {
  state.observer?.disconnect();
  const fixed = mode === 'fixed';
  const own = Math.round((window.devicePixelRatio || 1) * 100) / 100;
  const options = [...new Set([...DPRS, own].filter((d) => d >= 1 && d <= 4))].sort((a, b) => a - b);
  const maxH = Math.max(...options.map((d) => backingStore(VIEW.w, GRID_H, d).h), CHROMIUM.side) * 1.04;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A grid of ${n(VIEW.rows)} rows of ${VIEW.cellH} px and ${COLS} columns of ${VIEW.cellW} px, seen through an ${VIEW.w} × ${VIEW.h} px window. ${fixed
      ? 'One canvas the size of the window, with devicePixelRatio bitmap pixels for each CSS pixel. On each scroll frame it copies itself up or down and draws only the rows that came into view.'
      : 'One canvas as tall as all the rows, drawn once, with devicePixelRatio bitmap pixels for each CSS pixel. Scrolling just moves it.'}</p>
    <fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-min-w-0 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">Screen's devicePixelRatio</legend>
      <div class="dk-flex dk-wrap dk-gap-8 dk-fs-13">${options.map((d) => `<label class="dk-flex dk-items-center dk-gap-4 dk-pointer"><input type="radio" name="grid-dpr-${mode}" value="${d}"${d === state.dpr ? ' checked' : ''}> ${d}${d === own ? ' (this screen)' : ''}</label>`).join('')}</div>
    </fieldset>
    <div class="dk-mt-10">${btn('Scroll for one minute', 'data-run', true)}</div>
    <canvas data-bars class="dk-block dk-w-full dk-mt-10" role="img"></canvas>
    <ul class="dk-list-none dk-m-t6 dk-p-0 dk-fs-12 dk-muted dk-break" data-legend></ul>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></div>`;

  const canvas = vp.querySelector('[data-bars]');
  const legend = vp.querySelector('[data-legend]');
  const out = vp.querySelector('[data-out]');
  const show = () => {
    const tall = backingStore(VIEW.w, GRID_H, state.dpr);
    const screen = backingStore(VIEW.w, VIEW.h, state.dpr);
    draw(canvas, mode, state.dpr, maxH);
    canvas.setAttribute('aria-label', `Bitmap heights to scale at devicePixelRatio ${state.dpr}: tall canvas ${n(tall.h)} pixels, screen-sized canvas ${n(screen.h)} pixels, Chromium's limit ${n(CHROMIUM.side)} pixels.`);
    legend.innerHTML = `<li>Top bar: one canvas as tall as the grid, ${dim(tall)} pixels, ${mib(tall.mib)} MiB${tall.fits ? '' : ', over the limit'}.</li>
      <li class="dk-mt-4">Lower bar: a screen-sized canvas, ${dim(screen)} pixels, ${mib(screen.mib)} MiB.</li>
      <li class="dk-mt-4">Dashed line: Chromium's limit of ${n(CHROMIUM.side)} pixels a side.</li>`;
    out.innerHTML = state.ran ? summary(mode, state.dpr, minute(state.dpr)) : 'Pick a devicePixelRatio and press "Scroll for one minute".';
  };
  for (const radio of vp.querySelectorAll(`[name="grid-dpr-${mode}"]`)) {
    radio.addEventListener('change', () => { state.dpr = Number(radio.value); show(); });
  }
  vp.querySelector('[data-run]').addEventListener('click', () => { state.ran = true; show(); });
  state.redraw = () => draw(canvas, mode, state.dpr, maxH);
  if (typeof ResizeObserver === 'function') {
    state.observer = new ResizeObserver(state.redraw);
    state.observer.observe(canvas);
  }
  show();
}

export function initDemo(root) {
  document.addEventListener('themechange', () => state.redraw?.());
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
