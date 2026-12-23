import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Model ported from book chapter 40, design-tokens-perf.ts (v3.1.0).
export const WRITE_MS = 0.001;
export const RESTYLE_MS = 0.002;
export const LAYOUT_MS = 0.004;

export function mulberry32(seed) {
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

export const dashboard = (rng, widgets) => Array.from({ length: widgets }, () => 100 + Math.floor(rng.next() * 700));

export const NAMES = ['Revenue by day', 'Orders by region', 'Refund rate', 'Sessions by channel', 'Top products', 'Customer map', 'Checkout funnel', 'Average order value', 'Returning customers', 'Recent orders', 'Conversion rate', 'Ad spend by campaign'];
export const SIZES = dashboard(mulberry32(40), NAMES.length);
export const PAGE = SIZES.reduce((a, b) => a + b, 0);
export const START = NAMES.indexOf('Refund rate');

// kind: inline, root, scoped, layout or contained. A fifth of a widget's elements read the accent.
export function tokenUpdate(widgets, w, kind) {
  const page = widgets.reduce((a, b) => a + b, 0);
  const size = widgets[w];
  const users = Math.ceil(size / 5);
  const writes = kind === 'inline' ? users : 1;
  const restyled = kind === 'inline' ? users : kind === 'root' ? page : size;
  const laidOut = kind === 'layout' ? page : kind === 'contained' ? size : 0;
  return { size, users, writes, restyled, laidOut, ms: writes * WRITE_MS + restyled * RESTYLE_MS + laidOut * LAYOUT_MS };
}

export function tokenRun(widgets, kind) {
  const r = widgets.map((_, w) => tokenUpdate(widgets, w, kind));
  const mean = (f) => Math.round(r.reduce((a, x) => a + f(x), 0) / r.length);
  return { writes: mean((x) => x.writes), restyled: mean((x) => x.restyled), laidOut: mean((x) => x.laidOut), ms: Math.round((r.reduce((a, x) => a + x.ms, 0) / r.length) * 100) / 100 };
}

export const KIND = { broken: { color: 'root', gap: 'layout' }, fixed: { color: 'scoped', gap: 'contained' } };

export function change(mode, what, w) {
  const kind = KIND[mode][what];
  return { kind, ...tokenUpdate(SIZES, w, kind), mean: tokenRun(SIZES, kind).ms, inline: tokenUpdate(SIZES, w, 'inline') };
}

const n = (x) => x.toLocaleString('en-US');
export const ms = (x) => x.toFixed(2);

export function headline(mode, what, w) {
  const r = change(mode, what, w);
  const rest = n(PAGE - r.size);
  if (what === 'color') return mode === 'broken'
    ? { tone: 'bad', text: `One write on :root restyled all ${n(r.restyled)} elements on the page, to recolor a widget of ${n(r.size)}.` }
    : { tone: 'ok', text: `One write on the widget restyled its ${n(r.restyled)} elements. The other ${rest} were left alone.` };
  return mode === 'broken'
    ? { tone: 'bad', text: `The widget's new height moves the widgets after it, and the whole page, all ${n(r.laidOut)} elements, was laid out again.` }
    : { tone: 'ok', text: `The widget keeps its size and contain: strict keeps layout inside it, so ${n(r.laidOut)} elements were laid out. The other ${rest} stayed put.` };
}

const SVG = (inner) => `<svg viewBox="0 0 100 10" preserveAspectRatio="none" height="16" class="dk-block dk-w-full dk-mt-4" aria-hidden="true" focusable="false">${inner}</svg>`;
const swatch = (cls, extra = '') => `<svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true" focusable="false"><rect x="0.5" y="0.5" width="13" height="9" class="${cls}" fill="currentColor" ${extra}></rect></svg>`;
const LEGEND = [['dk-warn', 'this widget'], ['dk-ink', 'other widgets that did work'], ['dk-muted', 'left alone', 'fill-opacity=".2" stroke="currentColor"']]
  .map(([cls, label, extra]) => `<span class="dk-flex dk-items-center dk-gap-4">${swatch(cls, extra)}${label}</span>`).join('');

function strip(w, all) {
  let x = 0;
  return SVG(SIZES.map((s, i) => {
    const cls = i === w ? 'dk-warn' : all ? 'dk-ink' : 'dk-muted';
    const faint = i !== w && !all ? ' fill-opacity=".2"' : '';
    const rect = `<rect x="${((x / PAGE) * 100).toFixed(2)}" width="${Math.max(0.3, (s / PAGE) * 100 - 0.5).toFixed(2)}" height="10" class="${cls}" fill="currentColor"${faint}></rect>`;
    x += s;
    return rect;
  }).join(''));
}

function report(mode, what, w) {
  const r = change(mode, what, w);
  const h = headline(mode, what, w);
  const extra = mode === 'fixed' && what === 'color'
    ? ` An inline color on each of the ${r.inline.users} elements that read the accent would be ${r.inline.writes} writes and ${ms(r.inline.ms)} ms, with the value copied into ${r.inline.users} places.`
    : '';
  return `
    <p class="dk-m-0">${status(h.text, h.tone)}</p>
    <p class="dk-m-t6">${NAMES[w]}: ${n(r.writes)} style write, ${n(r.restyled)} of ${n(PAGE)} elements restyled, ${n(r.laidOut)} laid out. Model time ${ms(r.ms)} ms.</p>
    <p class="dk-m-t8 dk-fs-12 dk-fw-400 dk-muted">Restyled: ${n(r.restyled)} of ${n(PAGE)}, one block per widget, sized by its elements</p>
    ${strip(w, r.restyled === PAGE)}
    <p class="dk-m-t6 dk-fs-12 dk-fw-400 dk-muted">Laid out: ${n(r.laidOut)} of ${n(PAGE)}</p>
    ${r.laidOut ? strip(w, r.laidOut === PAGE) : SVG('<rect width="100" height="10" class="dk-muted" fill="currentColor" fill-opacity=".2"></rect>')}
    <p class="dk-m-t6 dk-fs-12 dk-fw-400 dk-muted dk-flex dk-wrap dk-gap-10 dk-items-center">${LEGEND}</p>
    <p class="dk-m-t8 dk-fs-12 dk-fw-400 dk-muted">The same change averaged over all 12 widgets: ${ms(r.mean)} ms in the model.${extra}</p>`;
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A dashboard of 12 widgets and ${n(PAGE)} elements. ${fixed
      ? "The color picker writes the accent on the widget's own root element. Each widget has a fixed height from its grid row, and <code>contain: strict</code>."
      : "Every widget's accent is a token on <code>:root</code>, so the color picker writes there. Spacing is a token on each widget, and each widget is as tall as its content."}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="rowr-widget">Widget</label>
    <select id="rowr-widget" data-widget class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${NAMES.map((name, i) => `<option value="${i}"${i === ui.w ? ' selected' : ''}>${name}, ${n(SIZES[i])} elements</option>`).join('')}
    </select>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Recolor the widget', 'data-run', true)}${btn('Make it compact', 'data-gap')}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>`;
  const out = vp.querySelector('[data-out]');
  const run = (what) => { ui.what = what; out.innerHTML = report(mode, what, ui.w); };
  vp.querySelector('[data-widget]').addEventListener('change', (e) => { ui.w = Number(e.target.value); if (ui.what) run(ui.what); });
  vp.querySelector('[data-run]').addEventListener('click', () => run('color'));
  vp.querySelector('[data-gap]').addEventListener('click', () => run('gap'));
  if (ui.what) run(ui.what);
}

export function initDemo(root) {
  const ui = { w: START, what: '' };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
