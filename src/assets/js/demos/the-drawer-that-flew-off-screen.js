import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const K = 170;
export const C = 26;
export const SECONDS = 2;
export const MAX_STEP = 1 / 240;
export const FRAME_MS = [16.7, 50, 100, 150, 250, 1000];
export const dtOf = (ms) => (ms === 16.7 ? 1 / 60 : ms / 1000);

// Chapter 78's two integrators, line for line, so the demo's numbers match the book's table.
export function springEuler(dt, seconds, k = K, c = C) {
  let x = 0;
  let v = 0;
  let peak = 0;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const a = -k * (x - 1) - c * v;
    x += v * dt;
    v += a * dt;
    peak = Math.max(peak, Math.abs(x));
  }
  return { final: x, peak };
}

export function springSubstepped(dt, seconds, k = K, c = C, maxStep = MAX_STEP) {
  let x = 0;
  let v = 0;
  let peak = 0;
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    const n = Math.ceil(dt / maxStep);
    for (let i = 0; i < n; i++) {
      v += (-k * (x - 1) - c * v) * (dt / n);
      x += v * (dt / n);
    }
    peak = Math.max(peak, Math.abs(x));
  }
  return { final: x, peak };
}

export function eulerStep(s, dt, k = K, c = C) {
  const a = -k * (s.x - 1) - c * s.v;
  s.x += s.v * dt;
  s.v += a * dt;
  return 1;
}

export function substep(s, dt, k = K, c = C, maxStep = MAX_STEP) {
  const n = Math.ceil(dt / maxStep);
  for (let i = 0; i < n; i++) {
    s.v += (-k * (s.x - 1) - c * s.v) * (dt / n);
    s.x += s.v * (dt / n);
  }
  return n;
}

// Speed first, but one step per frame: the integrator change without the substeps.
export function semiImplicitStep(s, dt, k = K, c = C) {
  s.v += (-k * (s.x - 1) - c * s.v) * dt;
  s.x += s.v * dt;
  return 1;
}

export function frames(ms, firstOnly = false, seconds = SECONDS) {
  const dt = dtOf(ms);
  const out = [];
  if (!firstOnly) {
    for (let t = 0; t < seconds - 1e-9; t += dt) out.push(dt);
    return out;
  }
  out.push(dt);
  for (let t = dt; t < seconds - 1e-9; t += 1 / 60) out.push(1 / 60);
  return out;
}

const STEPS = { broken: eulerStep, fixed: substep, semi: semiImplicitStep };

export function simulate(mode, ms, firstOnly = false) {
  const s = { x: 0, v: 0 };
  let t = 0;
  const path = frames(ms, firstOnly).map((dt) => {
    const n = STEPS[mode](s, dt);
    t += dt;
    return { t, x: s.x, n, dt };
  });
  const peak = path.reduce((m, p) => Math.max(m, Math.abs(p.x)), 0);
  const offAt = path.map((p, i) => (p.x > 2 || p.x < 0 ? i : -1)).filter((i) => i >= 0);
  return { mode, ms, firstOnly, path, peak, final: s.x, end: t, off: offAt.length, lastOff: offAt.length ? path[offAt[offAt.length - 1]] : null, substeps: path[0].n, settled: settledAt(path) };
}

export function settledAt(path, tol = 0.01) {
  let i = path.length;
  while (i > 0 && Math.abs(path[i - 1].x - 1) <= tol) i--;
  return i < path.length ? path[i].t : null;
}

export function where(x) {
  if (x > 2) return 'off screen, right';
  if (x < 0) return 'off screen, left';
  if (x === 0) return 'closed';
  if (Math.abs(x - 1) < 0.005) return 'open';
  if (x > 1) return `${Math.round((x - 1) * 100)}% past open`;
  return `${Math.round(x * 100)}% of the way in`;
}

export function fmt(x) {
  const a = Math.abs(x);
  const s = a >= 1000 ? Math.round(x).toLocaleString('en-US') : a >= 10 ? x.toFixed(1) : x.toFixed(3);
  return s.replace('-', '\u2212');
}

const msText = (t) => `${Math.round(t * 1000).toLocaleString('en-US')} ms`;
const msLabel = (ms) => (ms === 1000 ? '1 s' : `${ms} ms`);
const longFirst = (r) => r.firstOnly && r.ms !== 16.7;
const frameLabel = (r) => (longFirst(r) ? `one ${msLabel(r.ms)} frame, then 16.7 ms frames` : `${msLabel(r.ms)} frames`);

export function summary(r, other) {
  const end = `${fmt(r.final)} after ${msText(r.end)}`;
  if (r.mode === 'fixed') {
    const vs = other.off
      ? ` One Euler step per frame reaches ${fmt(other.peak)} on the same frames.`
      : other.peak > 1.005
        ? ` One Euler step per frame overshoots to ${fmt(other.peak)} on the same frames.`
        : ' One Euler step per frame does as well at this frame time.';
    return `${status(`Largest position ${fmt(r.peak)}, and ${end}.`, 'ok')} With ${frameLabel(r)}, the ${longFirst(r) ? 'long frame' : 'spring'} ran ${r.substeps} substeps${longFirst(r) ? '' : ' per frame'}.${vs}`;
  }
  const vs = ` Substepped, the same frames peak at ${fmt(other.peak)}.`;
  if (r.off) {
    const tail = r.settled !== null
      ? `, then came back in from the ${r.lastOff.x > 2 ? 'right' : 'left'} and settled by ${msText(r.settled)}.`
      : `, and it is at ${end}.`;
    return `${status(`Largest position ${fmt(r.peak)}, where 1 is open.`, 'bad')} With ${frameLabel(r)}, the drawer was off screen in ${r.off} of ${r.path.length} frames${tail}${vs}`;
  }
  if (r.peak > 1.005) {
    return `${status(`Largest position ${fmt(r.peak)}: ${Math.round((r.peak - 1) * 100)}% of its width past open.`, 'warn')} With ${frameLabel(r)}, it overshot and came back, ending at ${end}.${vs}`;
  }
  return `${status(`Largest position ${fmt(r.peak)}, and ${end}.`, 'ok')} At ${frameLabel(r)}, one Euler step per frame is fine. Try 150 ms or 250 ms.`;
}

export function sample(n) {
  if (n <= 16) return [...Array(n).keys()];
  const step = Math.ceil(n / 10);
  const idx = new Set([n - 1]);
  for (let i = 0; i < n; i += step) idx.add(i);
  return [...idx].sort((a, b) => a - b);
}

function table(r) {
  const peakAt = r.path.findIndex((p) => Math.abs(p.x) === r.peak);
  const rows = [...new Set([...sample(r.path.length), peakAt])].sort((a, b) => a - b);
  const td = 'dk-text-left dk-p-4-6 dk-border-b';
  return `<p class="dk-m-b4 dk-fs-12 dk-muted">${rows.length === r.path.length ? `All ${r.path.length} frames` : `${rows.length} of ${r.path.length} frames, with the largest`}:</p>
    <table class="dk-w-full dk-collapse dk-fs-12 dk-tabular">
      <thead><tr><th class="${td}" scope="col">Frame</th><th class="${td}" scope="col">Time</th><th class="${td}" scope="col">Position</th><th class="${td}" scope="col">Drawer</th></tr></thead>
      <tbody>${rows.map((i) => {
        const p = r.path[i];
        const w = where(p.x);
        const tone = w.startsWith('off') ? 'dk-bad' : w.includes('past') ? 'dk-warn' : '';
        return `<tr><td class="${td}">${i + 1}</td><td class="${td}">${msText(p.t)}</td><td class="${td}">${fmt(p.x)}</td><td class="${td} ${tone}">${w}</td></tr>`;
      }).join('')}</tbody>
    </table>`;
}

function setup(vp, mode, state) {
  clearTimeout(state.timer);
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A spring with stiffness 170 and damping 26 pulls the drawer from closed (0) to open (1). ${fixed ? 'Each frame is split into substeps of at most 1/240 s, and each substep changes the speed first, then the position.' : 'Each frame is one explicit Euler step, as long as the frame: move with the old speed, then change the speed.'}</p>
    <fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-min-w-0 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">Frame time</legend>
      <div class="dk-flex dk-wrap dk-gap-8 dk-fs-13">${FRAME_MS.map((ms) => `<label class="dk-flex dk-items-center dk-gap-4 dk-pointer"><input type="radio" name="drawer-frame-ms" value="${ms}"${ms === state.ms ? ' checked' : ''}> ${msLabel(ms)}</label>`).join('')}</div>
    </fieldset>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer dk-accent"><input type="checkbox" data-first${state.firstOnly ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">Only the first frame is that long, then 16.7 ms (one long task, or a tab that was hidden)</span></label>
    <div class="dk-mt-10">${btn('Open the drawer', 'data-run', true)}</div>
    <div class="dk-relative dk-overflow-hidden dk-border dk-r-8 dk-bg-surface-2 dk-mt-10" aria-hidden="true">
      <div class="dk-bg dk-border dk-r-6 dk-p-10-12 dk-fs-13 dk-break" data-drawer><strong>Compose</strong><br><span class="dk-muted dk-fs-12">To, subject and message</span></div>
    </div>
    <p class="dk-m-t6 dk-fs-12 dk-muted dk-tabular dk-break" data-now>Closed, position 0.</p>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></div>
    <div class="dk-overflow-x-auto dk-mt-8" data-table></div>`;

  const drawer = vp.querySelector('[data-drawer]');
  const now = vp.querySelector('[data-now]');
  const out = vp.querySelector('[data-out]');
  const tbl = vp.querySelector('[data-table]');
  const place = (x) => { drawer.style.transform = `translateX(${(x - 1) * 100}%)`; };
  place(0);

  for (const radio of vp.querySelectorAll('[name="drawer-frame-ms"]')) {
    radio.addEventListener('change', () => { state.ms = Number(radio.value); });
  }
  vp.querySelector('[data-first]').addEventListener('change', (e) => { state.firstOnly = e.target.checked; });

  vp.querySelector('[data-run]').addEventListener('click', () => {
    clearTimeout(state.timer);
    const r = simulate(mode, state.ms, state.firstOnly);
    const other = simulate(fixed ? 'broken' : 'fixed', state.ms, state.firstOnly);
    const show = (i) => {
      const p = r.path[i];
      place(p.x);
      now.textContent = `Frame ${i + 1} of ${r.path.length}, ${msText(p.t)}: position ${fmt(p.x)}, ${where(p.x)}.`;
    };
    const finish = () => {
      show(r.path.length - 1);
      out.innerHTML = summary(r, other);
      tbl.innerHTML = table(r);
    };
    tbl.innerHTML = '';
    place(0);
    if (PRM) { finish(); return; }
    out.textContent = `Opening the drawer with ${frameLabel(r)}.`;
    let i = 0;
    const tick = () => {
      show(i);
      i += 1;
      if (i < r.path.length) state.timer = setTimeout(tick, r.path[i].dt * 1000);
      else finish();
    };
    state.timer = setTimeout(tick, r.path[0].dt * 1000);
  });
}

export function initDemo(root) {
  const state = { ms: 250, firstOnly: false, timer: 0 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', state),
    renderFixed: (vp) => setup(vp, 'fixed', state),
  });
}
