import { wireToggleDemo } from './_demo-utils.js';

export const W = 320;
export const H = 172;
const rad = (deg) => (deg * Math.PI) / 180;
// Canvas order, as setTransform and DOMMatrix a to f.
export const translate = (x, y) => [1, 0, 0, 1, x, y];
export const rotate = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg)), -Math.sin(rad(deg)), Math.cos(rad(deg)), 0, 0];
export const multiply = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export function invert(m) {
  const det = m[0] * m[3] - m[1] * m[2];
  return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}

// name, parent row, local transform, width, height; later rows paint on top.
const NODES = [
  ['Sprint 12', -1, translate(8, 10), 186, 150],
  ['Ship it', 0, translate(14, 22), 78, 52],
  ['Fix login', 0, translate(62, 58), 78, 52],
  ['Ideas', -1, [translate(262, 80), rotate(35), translate(-35, -25)].reduce(multiply), 70, 50],
  ['Bugs', -1, translate(214, 112), 72, 46],
];

export function buildBoard() {
  const shapes = [];
  for (const [name, parent, local, w, h] of NODES) {
    const world = parent < 0 ? local : multiply(shapes[parent].world, local);
    const pts = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => apply(world, x, y));
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    shapes.push({ name, w, h, world, inverse: invert(world), box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } });
  }
  return shapes;
}

export const inBox = (s, x, y) => x >= s.box.x0 && x <= s.box.x1 && y >= s.box.y0 && y <= s.box.y1;
export function contains(s, x, y) {
  const [lx, ly] = apply(s.inverse, x, y);
  return lx >= 0 && lx <= s.w && ly >= 0 && ly <= s.h;
}
export const pickInDrawOrder = (shapes, x, y) => shapes.find((s) => inBox(s, x, y)) ?? null;
export function pickFromTop(shapes, x, y) {
  for (let i = shapes.length - 1; i >= 0; i--) if (contains(shapes[i], x, y)) return shapes[i];
  return null;
}
// The last-drawn shape that covers a point is what the canvas shows there.
export const drawnAt = pickFromTop;

export const PROBES = [
  { x: 85, y: 76, what: 'Fix login, where it covers Ship it' },
  { x: 34, y: 74, what: 'Ship it' },
  { x: 170, y: 40, what: 'empty space in the frame' },
  { x: 226, y: 50, what: 'the empty corner beside Ideas' },
  { x: 232, y: 117, what: 'Bugs, just under Ideas' },
  { x: 284, y: 95, what: 'Ideas itself' },
];
const label = (s) => (s ? s.name : 'nothing');

export function tryProbes(shapes, pick) {
  return PROBES.map((p) => {
    const seen = label(drawnAt(shapes, p.x, p.y));
    const picked = label(pick(shapes, p.x, p.y));
    return { ...p, seen, picked, right: seen === picked };
  });
}

export function mismatch(shapes, pick) {
  let wrong = 0;
  let onShape = 0;
  let wrongOnShape = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const seen = drawnAt(shapes, x + 0.5, y + 0.5);
    const bad = pick(shapes, x + 0.5, y + 0.5) !== seen;
    wrong += bad;
    if (seen) { onShape += 1; wrongOnShape += bad; }
  }
  return { points: W * H, wrong, onShape, wrongOnShape, pct: Math.round((100 * wrong) / (W * H)) };
}

function why(shapes, s, x, y, fixed) {
  if (fixed) return s ? `Checked from the top down, ${s.name} is the first shape that covers this point.` : 'No shape covers this point, so the selection is cleared.';
  if (!s) return 'No box holds this point.';
  if (!contains(s, x, y)) return `The point is inside the upright box around ${s.name}, outside the tilted note itself.`;
  const seen = drawnAt(shapes, x, y);
  return seen === s ? `${s.name} is the first shape in drawing order whose box holds the point.` : `${s.name} is drawn under ${seen.name}, and the loop starts at the bottom.`;
}

function tokens(el) {
  const cs = getComputedStyle(el);
  const v = (n) => cs.getPropertyValue(`--casebook-${n}`).trim();
  return { bg: v('bg'), frame: v('surface-2'), note: v('surface'), line: v('border-2'), ink: v('ink'), muted: v('ink-muted'), accent: v('accent'), ok: v('ok'), bad: v('critical'), font: cs.fontFamily };
}

function draw(canvas, shapes, st) {
  const t = tokens(canvas);
  const dpr = canvas.width / W;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = t.line;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, W - 1, H - 1);
  const onShape = (s, fn) => {
    ctx.setTransform(...multiply([dpr, 0, 0, dpr, 0, 0], s.world));
    fn();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  shapes.forEach((s, i) => onShape(s, () => {
    ctx.fillStyle = i === 0 ? t.frame : t.note;
    ctx.fillRect(0, 0, s.w, s.h);
    ctx.strokeStyle = t.line;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s.w - 1, s.h - 1);
    ctx.fillStyle = t.ink;
    ctx.font = `600 13px ${t.font}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = i === 0 ? 'left' : 'center';
    ctx.fillText(s.name, i === 0 ? 8 : s.w / 2, i === 0 ? 12 : s.h / 2);
  }));
  const outline = (s, colour, width) => onShape(s, () => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.strokeRect(0, 0, s.w, s.h);
  });
  if (st.hover && st.hover !== st.sel) outline(st.hover, t.accent, 2);
  if (st.sel) {
    outline(st.sel, st.selRight ? t.ok : t.bad, 3);
    if (!st.fixed) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = t.bad;
      ctx.lineWidth = 1.5;
      const b = st.sel.box;
      ctx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      ctx.setLineDash([]);
    }
  }
  ctx.font = `700 11px ${t.font}`;
  ctx.textAlign = 'center';
  (st.probes || []).forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
    ctx.fillStyle = p.right ? t.ok : t.bad;
    ctx.fill();
    ctx.fillStyle = t.bg;
    ctx.fillText(String(i + 1), p.x, p.y + 0.5);
  });
  if (st.point) {
    const [x, y] = st.point;
    ctx.strokeStyle = t.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
    ctx.stroke();
  }
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const pick = fixed ? pickFromTop : pickInDrawOrder;
  const shapes = buildBoard();
  const dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), 3);
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">${fixed
      ? 'The editor checks shapes from the last drawn to the first, and maps the point into each shape\'s own space before comparing it with the width and height.'
      : 'The editor checks shapes in the order it drew them, and takes the first whose upright box holds the point. The dashed line shows the box it used.'}</p>
    <p id="cnf-keys-${mode}" style="margin:6px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Click a shape. By keyboard: Tab to the board, move the crosshair with the arrow keys (Shift for bigger steps), and press Enter to click.</p>
    <canvas data-board tabindex="0" role="application" aria-label="Whiteboard with a frame, three notes and one tilted note" aria-describedby="cnf-keys-${mode}" width="${Math.round(W * dpr)}" height="${Math.round(H * dpr)}" style="display:block;width:100%;max-width:480px;height:auto;margin-top:8px;touch-action:manipulation;"></canvas>
    <button class="dk-btn dk-mt-8" type="button" data-run>Try six clicks</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;overflow-wrap:anywhere;">Nothing selected yet.</div>`;
  const canvas = vp.querySelector('[data-board]');
  const out = vp.querySelector('[data-out]');
  const st = { fixed, hover: null, sel: null, selRight: true, point: null, probes: null };
  const redraw = () => draw(canvas, shapes, st);
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  };
  const select = (x, y) => {
    const s = pick(shapes, x, y);
    const seen = drawnAt(shapes, x, y);
    Object.assign(st, { sel: s, selRight: s === seen, point: [x, y], probes: null });
    redraw();
    const where = `${Math.round(x)}, ${Math.round(y)}`;
    out.innerHTML = `<strong class="dk-${s === seen ? 'ok' : 'bad'}">Selected ${label(s)}.</strong> At ${where} the board shows ${seen ? seen.name : 'empty space'}. ${why(shapes, s, x, y, fixed)}`;
  };

  canvas.addEventListener('pointermove', (e) => {
    const s = pick(shapes, ...at(e));
    canvas.style.cursor = s ? 'pointer' : 'default';
    if (s !== st.hover) { st.hover = s; redraw(); }
  });
  canvas.addEventListener('pointerleave', () => { st.hover = null; redraw(); });
  canvas.addEventListener('click', (e) => select(...at(e)));
  canvas.addEventListener('focus', () => { if (!st.point) { st.point = [PROBES[0].x, PROBES[0].y]; redraw(); } });
  canvas.addEventListener('keydown', (e) => {
    const step = e.shiftKey ? 24 : 8;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const [x, y] = st.point || [PROBES[0].x, PROBES[0].y];
    if (moves[e.key]) {
      e.preventDefault();
      st.point = [Math.min(W - 1, Math.max(0, x + moves[e.key][0])), Math.min(H - 1, Math.max(0, y + moves[e.key][1]))];
      st.hover = pick(shapes, ...st.point);
      redraw();
      out.textContent = `Crosshair at ${st.point.map(Math.round).join(', ')}, over ${label(drawnAt(shapes, ...st.point))}. Press Enter to click.`;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(x, y);
    }
  });
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const rows = tryProbes(shapes, pick);
    const wrong = rows.filter((r) => !r.right).length;
    const m = mismatch(shapes, pick);
    Object.assign(st, { sel: null, hover: null, point: null, probes: rows });
    redraw();
    out.innerHTML = `
      <ol style="margin:0;padding-left:20px;">${rows.map((r) => `<li style="padding:2px 0;">${r.what}: <strong class="dk-${r.right ? 'ok' : 'bad'}">selected ${r.picked}</strong></li>`).join('')}</ol>
      <p style="margin:8px 0 0;"><strong class="dk-${wrong ? 'bad' : 'ok'}">${wrong} of ${rows.length} clicks selected the wrong thing.</strong> Of the board's ${m.points.toLocaleString('en-GB')} points, ${m.wrong.toLocaleString('en-GB')} (${m.pct}%) select something other than what is drawn there.</p>`;
  });

  const live = () => { if (canvas.isConnected) redraw(); else { mo.disconnect(); mq.removeEventListener('change', live); } };
  const mo = new MutationObserver(live);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-look', 'class'] });
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  mq.addEventListener('change', live);
  redraw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
