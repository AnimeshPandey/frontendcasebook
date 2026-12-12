import { wireToggleDemo, PRM } from './_demo-utils.js';

const STIFFNESS = 170;
const DAMPING = 26;
const HITCH = 0.45;
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const LABELS = ['Day', 'Week', 'Month'];
const BTN = 'padding:8px 14px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  let raf = 0;
  let ro = null;
  teardown = () => { ac.abort(); cancelAnimationFrame(raf); timers.forEach(clearTimeout); ro?.disconnect(); };
  const spring = mode === 'fixed';

  vp.innerHTML = `
    <div data-seg role="group" aria-label="Date range" style="position:relative;display:grid;grid-template-columns:repeat(3,1fr);padding:4px;border-radius:12px;background:#ece8df;max-width:460px;font:600 14px/1 system-ui,sans-serif;">
      <div data-pill aria-hidden="true" style="position:absolute;top:4px;bottom:4px;left:4px;border-radius:9px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.18);transform:translateX(0px);will-change:transform;${spring ? '' : 'transition:transform 500ms ease;'}"></div>
      ${LABELS.map((l, i) => `<button type="button" data-go="${i}" aria-pressed="${i === 0}" style="position:relative;padding:12px 0;border:0;background:none;font:inherit;color:#1f1d1a;cursor:pointer;">${l}</button>`).join('')}
    </div>
    <button type="button" data-auto style="${BTN}margin-top:12px;">Change its mind mid-move</button>
    <p style="margin:8px 0 0;font-family:var(--casebook-mono,monospace);font-size:12px;color:var(--casebook-ink-muted);">${spring ? `spring: stiffness ${STIFFNESS}, damping ${DAMPING}, current speed kept on every change` : 'transition: transform 500ms ease'}</p>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-top:10px;font-size:12.5px;">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Changes while moving</div><div data-moving style="font-size:20px;font-weight:700;color:var(--casebook-ink);">0</div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Sudden slowdowns mid-move</div><div data-hitches style="font-size:20px;font-weight:700;color:${OK};">0</div></div>
    </div>
    <p data-note role="status" style="margin:8px 0 0;font-size:13px;color:var(--casebook-ink);">${PRM ? 'Reduced motion is on, so the indicator jumps without animating in both modes.' : 'Click Week, then Month before the indicator gets there. Or use the button.'}</p>`;

  const seg = vp.querySelector('[data-seg]');
  const pill = vp.querySelector('[data-pill]');
  const buttons = [...vp.querySelectorAll('[data-go]')];
  const out = { moving: vp.querySelector('[data-moving]'), hitches: vp.querySelector('[data-hitches]'), note: vp.querySelector('[data-note]') };
  const stopX = (i) => buttons[i].offsetLeft - 4;
  let index = 0;
  let x = 0;
  let v = 0;
  let target = 0;
  let moving = 0;
  let hitches = 0;
  let lastT = 0;
  let lastX = 0;
  let vs = [0, 0];
  let cooldown = 0;
  let quiet = 0;

  const place = (px) => { pill.style.transform = `translateX(${px}px)`; };
  const size = () => { pill.style.width = `${buttons[0].offsetWidth}px`; };
  const sampleX = () => (spring ? x : new DOMMatrixReadOnly(getComputedStyle(pill).transform).m41);

  const frame = (t) => {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (spring) {
      v += (STIFFNESS * (target - x) - DAMPING * v) * dt;
      x += v * dt;
      place(x);
    }
    const nx = sampleX();
    const nv = (nx - lastX) / dt;
    const prev = Math.max(Math.abs(vs[0]), Math.abs(vs[1]));
    const sameWay = vs[1] * nv > 0 && vs[0] * nv > 0;
    if (cooldown > 0) cooldown--;
    else if (sameWay && prev > 300 && Math.abs(nv) < prev * (1 - HITCH)) {
      hitches++;
      cooldown = 4;
      out.hitches.textContent = hitches;
      out.hitches.style.color = BAD;
    }
    vs = [vs[1], nv];
    lastX = nx;
    quiet = Math.abs(nv) < 1 && Math.abs(target - nx) < 0.5 ? quiet + 1 : 0;
    raf = quiet > 5 ? 0 : requestAnimationFrame(frame);
  };

  const go = (i) => {
    if (i === index) return;
    index = i;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    target = stopX(i);
    if (PRM) { x = target; v = 0; pill.style.transition = 'none'; place(target); return; }
    if (raf && Math.abs(vs[1]) > 50) {
      moving++;
      out.moving.textContent = moving;
      out.note.textContent = spring
        ? 'The spring starts each new move at the speed it already had, so it flows on to the new target.'
        : 'Each change starts a new 500 ms ease from the current position, and ease starts slowly, so the indicator stalls mid-move.';
    }
    if (!spring) place(target);
    if (!raf) { quiet = 0; vs = [0, 0]; lastX = sampleX(); lastT = performance.now(); raf = requestAnimationFrame(frame); }
  };

  size();
  ro = new ResizeObserver(() => {
    size();
    target = stopX(index);
    x = target; v = 0;
    const tr = pill.style.transition;
    pill.style.transition = 'none';
    place(target);
    pill.getBoundingClientRect();
    pill.style.transition = tr;
  });
  ro.observe(seg);

  buttons.forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go)), { signal: ac.signal }));
  vp.querySelector('[data-auto]').addEventListener('click', () => {
    timers.forEach(clearTimeout);
    timers.clear();
    [[0, 0], [1, 400], [2, 560], [1, 1900], [0, 2060]].forEach(([i, ms]) => {
      const id = setTimeout(() => { timers.delete(id); go(i); }, ms);
      timers.add(id);
    });
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
