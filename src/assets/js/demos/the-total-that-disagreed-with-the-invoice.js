import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

const f = Math.fround;
export const SIZES = [1_000, 10_000, 100_000, 1_000_000];
export const BLOCK = 256;
export const U32_MAX = 4_294_967_295;

// The book's seeded generator, so the prices match chapter 39's model.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Whole-cent prices from $0.01 to $100.00.
export function priceCents(seed, n) {
  const next = mulberry32(seed);
  return Uint32Array.from({ length: n }, () => 1 + Math.floor(next() * 10_000));
}

let cache = null;
export function prices(n) {
  if (!cache) cache = priceCents(39, SIZES[SIZES.length - 1]);
  return cache.subarray(0, n);
}

export function invoiceCents(cents) {
  let s = 0;
  for (const c of cents) s += c;
  return s;
}

export function f32Running(cents) {
  let s = 0;
  for (const c of cents) s = f(s + f(c / 100));
  return s;
}

export function f32Pairwise(cents) {
  const a = Float32Array.from(cents, (c) => c / 100);
  for (let len = a.length; len > 1; len = Math.ceil(len / 2)) {
    for (let i = 0; i < Math.ceil(len / 2); i++) a[i] = a[2 * i] + (2 * i + 1 < len ? a[2 * i + 1] : 0);
  }
  return a.length ? a[0] : 0;
}

export function f32Kahan(cents) {
  let s = 0;
  let comp = 0;
  for (const c of cents) {
    const y = f(f(c / 100) - comp);
    const t = f(s + y);
    comp = f(f(t - s) - y);
    s = t;
  }
  return s;
}

export function u32Total(cents) {
  let s = 0;
  for (const c of cents) s = (s + c) >>> 0;
  return s;
}

export function u32Blocks(cents, size = BLOCK) {
  let totalCents = 0;
  let largest = 0;
  let blocks = 0;
  for (let i = 0; i < cents.length; i += size) {
    const block = u32Total(cents.subarray(i, i + size));
    largest = Math.max(largest, block);
    totalCents += block;
    blocks++;
  }
  return { totalCents, largest, blocks };
}

export function f64Dollars(cents) {
  let s = 0;
  for (const c of cents) s += c / 100;
  return s;
}

// Distance between neighbouring f32 values at x: 24 significant bits.
export function f32Gap(x) {
  const v = Math.abs(f(x));
  let e = Math.floor(Math.log2(v));
  if (2 ** e > v) e--;
  if (2 ** (e + 1) <= v) e++;
  return 2 ** (e - 23);
}

export const METHODS = {
  pairwise: { mode: 'broken', label: 'Pairwise tree, as the team\u2019s reduction shader adds', dollars: f32Pairwise },
  running: { mode: 'broken', label: 'One running total, as a single GPU thread adds', dollars: f32Running },
  kahan: { mode: 'broken', label: 'Kahan compensated loop, still in f32', dollars: f32Kahan },
  blocks: { mode: 'fixed', label: 'Blocks of 256 in u32, then a JavaScript number (the team\u2019s fix)', cents: (c) => u32Blocks(c).totalCents },
  f64: { mode: 'fixed', label: 'Dollars in a JavaScript number (f64), on the CPU', dollars: f64Dollars },
  u32: { mode: 'fixed', label: 'One u32 total of cents, no blocks (the first try)', cents: u32Total },
};

export function compute(method, n) {
  const cents = prices(n);
  const m = METHODS[method];
  const exact = invoiceCents(cents);
  const raw = m.dollars ? m.dollars(cents) : m.cents(cents) / 100;
  const shown = m.dollars ? Math.round(raw * 100) : m.cents(cents);
  return { method, n, exact, raw, shown, off: shown - exact, rawOff: raw - exact / 100, gap: f32Gap(exact / 100), nearest: f(exact / 100), blocks: method === 'blocks' ? u32Blocks(cents) : null };
}

const usd = (cents) => `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const full = (x) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 10 })}`;
const tiny = (x) => (Math.abs(x) >= 0.01 ? full(Math.abs(x)) : `$${Math.abs(x).toExponential(1)}`);
const count = (n) => n.toLocaleString('en-US');

export function verdict(r) {
  const f32 = METHODS[r.method].mode === 'broken';
  if (r.off === 0) {
    const raw = r.rawOff === 0 ? 'The sum is exact, with no rounding at all.' : `Before rounding to cents it was off by ${tiny(r.rawOff)}, so the cents came out right.`;
    const extra = r.blocks ? ` ${count(r.blocks.blocks)} blocks; the largest is ${usd(r.blocks.largest)}, far below the u32 limit of ${usd(U32_MAX)}.` : '';
    const warn = f32 && r.exact < 13_107_200 ? ' Below $131,072, f32 values are less than a cent apart; try a bigger total.' : '';
    return `${status('Matches the invoices to the cent.', 'ok')} ${raw}${extra}${warn}`;
  }
  const head = status(`${usd(Math.abs(r.off))} ${r.off > 0 ? 'more' : 'less'} than the invoices.`, 'bad');
  if (!f32) return `${head} The total passed ${usd(U32_MAX)}, the most cents a u32 can hold, so it wrapped around and lost ${count(Math.abs(r.off))} cents.`;
  const reach = Math.round(r.nearest * 100) === r.exact
    ? 'An f32 that rounds to the invoice total exists; this way of adding missed it.'
    : `The closest f32 to the invoice total is ${full(r.nearest)}, so no f32 total can show it${r.raw === r.nearest ? ', and this method landed on that closest one' : ''}.`;
  return `${head} Each addition rounds to the nearest f32, and the errors add up. Near ${usd(r.exact)}, neighbouring f32 values are ${full(r.gap)} apart. ${reach}`;
}

function radios(name, items, checked) {
  return items.map(([value, label]) => `<label class="dk-flex dk-items-center dk-gap-6 dk-pointer dk-min-w-0"><input type="radio" name="${name}" value="${value}"${value === checked ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0 dk-break">${label}</span></label>`).join('');
}

function setup(vp, mode, state) {
  const fixed = mode === 'fixed';
  const methods = Object.entries(METHODS).filter(([, m]) => m.mode === mode);
  if (!methods.some(([k]) => k === state[mode])) state[mode] = methods[0][0];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The invoices add whole cents as integers. ${fixed ? 'This dashboard adds whole cents too, or dollars in a 64-bit JavaScript number.' : 'This dashboard turns each price into dollars as an f32, the 32-bit float a WGSL shader computes with, emulated here with Math.fround.'}</p>
    <fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-min-w-0 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">Line items</legend>
      <div class="dk-flex dk-wrap dk-gap-8 dk-fs-13">${radios(`invoice-n-${mode}`, SIZES.map((n) => [String(n), count(n)]), String(state.n))}</div>
    </fieldset>
    <fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-min-w-0 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">How the dashboard adds</legend>
      <div class="dk-grid dk-gap-4 dk-fs-13">${radios(`invoice-how-${mode}`, methods.map(([k, m]) => [k, m.label]), state[mode])}</div>
    </fieldset>
    <div class="dk-mt-10">${btn('Add up the prices', 'data-run', true)}</div>
    <dl class="dk-m-t10 dk-fs-13 dk-lh-15 dk-tabular dk-break" data-totals hidden>
      <dt class="dk-fw-700">Invoices, whole cents</dt><dd class="dk-m-0" data-exact></dd>
      <dt class="dk-fw-700 dk-mt-6">Dashboard</dt><dd class="dk-m-0" data-shown></dd>
      <dt class="dk-fw-700 dk-mt-6">Value before rounding to cents</dt><dd class="dk-m-0 dk-mono dk-fs-12" data-raw></dd>
    </dl>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></div>`;

  const out = vp.querySelector('[data-out]');
  const run = () => {
    const r = compute(state[mode], state.n);
    vp.querySelector('[data-exact]').textContent = usd(r.exact);
    vp.querySelector('[data-shown]').textContent = usd(r.shown);
    vp.querySelector('[data-raw]').textContent = String(r.raw);
    vp.querySelector('[data-totals]').hidden = false;
    out.innerHTML = `${count(r.n)} line items. ${verdict(r)}`;
    state.ran = true;
  };
  for (const input of vp.querySelectorAll(`[name="invoice-n-${mode}"]`)) input.addEventListener('change', () => { state.n = Number(input.value); if (state.ran) run(); });
  for (const input of vp.querySelectorAll(`[name="invoice-how-${mode}"]`)) input.addEventListener('change', () => { state[mode] = input.value; if (state.ran) run(); });
  vp.querySelector('[data-run]').addEventListener('click', run);
  if (state.ran) run();
}

export function initDemo(root) {
  const state = { n: 1_000_000, broken: 'pairwise', fixed: 'blocks', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', state),
    renderFixed: (vp) => setup(vp, 'fixed', state),
  });
}
