import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's sizes, in px at 100% zoom.
export const COL_W = 300;
export const ROW_H = 120;
export const NODE_W = 200;
export const NODE_H = 80;

export const STEPS = [
  { name: 'New order', after: [] },
  { name: 'Post to Slack', after: [0] },
  { name: 'Add to sheet', after: [0] },
  { name: 'Look up customer', after: [0] },
  { name: 'Check stock', after: [0] },
  { name: 'Score fraud risk', after: [3, 0] },
  { name: 'Back-order email', after: [4] },
  { name: 'Pick a warehouse', after: [4] },
  { name: 'Reserve items', after: [4] },
  { name: 'Charge card', after: [8, 5] },
  { name: 'Print the label', after: [7] },
  { name: 'Book a courier', after: [7] },
];
export const PARENTS = STEPS.map((s) => s.after);

// The book's layered layout: longest-path columns, median rows, centred.
export function layered(parents) {
  const layer = [];
  parents.forEach((ps, i) => (layer[i] = ps.length ? 1 + Math.max(...ps.map((p) => layer[p])) : 0));
  const kids = parents.map(() => []);
  parents.forEach((ps, c) => ps.forEach((p) => kids[p].push(c)));
  const rows = [];
  parents.forEach((_, i) => (rows[layer[i]] ??= []).push(i));
  const y = [];
  const place = (row) => row.forEach((i, k) => (y[i] = (k - (row.length - 1) / 2) * ROW_H));
  const median = (ns, fallback) => {
    const at = ns.map((n) => y[n]).sort((a, b) => a - b);
    const h = at.length >> 1;
    return at.length === 0 ? fallback : at.length % 2 ? at[h] : (at[h - 1] + at[h]) / 2;
  };
  const sortBy = (row, ns, fallback) => {
    row.sort((a, b) => median(ns(a), fallback(a)) - median(ns(b), fallback(b)) || fallback(a) - fallback(b) || a - b);
    place(row);
  };
  for (const row of rows) sortBy(row, (i) => parents[i], () => 0);
  for (let l = rows.length - 2; l >= 0; l--) sortBy(rows[l], (i) => kids[i], (i) => y[i]);
  for (let l = 1; l < rows.length; l++) sortBy(rows[l], (i) => parents[i], (i) => y[i]);
  return parents.map((_, i) => ({ x: layer[i] * COL_W, y: y[i] }));
}

export function placeNew(pos, ps) {
  const x = Math.max(...ps.map((p) => pos[p].x)) + COL_W;
  let y = pos[ps[0]].y;
  while (pos.some((q) => q.x === x && Math.abs(q.y - y) < ROW_H)) y += ROW_H;
  return { x, y };
}

const segments = (pos, parents) => parents.slice(0, pos.length).flatMap((ps, c) => ps.map((p) => ({ p, c, a: { x: pos[p].x + NODE_W, y: pos[p].y + NODE_H / 2 }, b: { x: pos[c].x, y: pos[c].y + NODE_H / 2 } })));
const orient = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
export function crossingPoints(pos, parents = PARENTS) {
  const segs = segments(pos, parents);
  const out = [];
  for (let i = 0; i < segs.length; i++)
    for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i];
      const t = segs[j];
      if (s.p === t.p || s.c === t.c) continue;
      if (orient(s.a, s.b, t.a) * orient(s.a, s.b, t.b) < 0 && orient(t.a, t.b, s.a) * orient(t.a, t.b, s.b) < 0) {
        const d = (s.b.x - s.a.x) * (t.b.y - t.a.y) - (s.b.y - s.a.y) * (t.b.x - t.a.x);
        const u = ((t.a.x - s.a.x) * (t.b.y - t.a.y) - (t.a.y - s.a.y) * (t.b.x - t.a.x)) / d;
        out.push({ x: s.a.x + u * (s.b.x - s.a.x), y: s.a.y + u * (s.b.y - s.a.y) });
      }
    }
  return out;
}
export const crossings = (pos, parents = PARENTS) => crossingPoints(pos, parents).length;
export const rowsTall = (pos) => (Math.max(...pos.map((p) => p.y)) - Math.min(...pos.map((p) => p.y))) / ROW_H + 1;
const same = (a, b) => a.x === b.x && a.y === b.y;
const movedBetween = (before, after) => before.map((_, i) => i).filter((i) => !same(before[i], after[i]));

export const start = () => ({ pos: [{ x: 0, y: 0 }], log: [] });
export function addStep(state, mode) {
  const k = state.pos.length;
  const pos = mode === 'broken' ? layered(PARENTS.slice(0, k + 1)) : [...state.pos, placeNew(state.pos, PARENTS[k])];
  const moved = movedBetween(state.pos, pos);
  return { pos, before: state.pos, moved, added: k, log: [...state.log, moved] };
}
export function tidyUp(state) {
  const pos = layered(PARENTS.slice(0, state.pos.length));
  return { ...state, pos, before: state.pos, moved: movedBetween(state.pos, pos), added: -1 };
}
export function build(mode, n = STEPS.length) {
  let s = start();
  while (s.pos.length < n) s = addStep(s, mode);
  return s;
}
export function tally(log) {
  return { additions: log.length, editsThatMoved: log.filter((m) => m.length).length, moves: log.flat().length, previousMoved: log.filter((m, k) => m.includes(k)).length };
}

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
// Each new node follows one of the last 8; some also join another.
export function grow(next, n) {
  const parents = [[]];
  for (let i = 1; i < n; i++) {
    const p = i - 1 - Math.floor(next() * Math.min(i, 8));
    const ps = [p];
    const q = Math.floor(next() * i);
    if (i > 3 && next() < 0.2 && q !== p) ps.push(q);
    parents.push(ps);
  }
  return parents;
}
export function session(parents, how) {
  let pos = [{ x: 0, y: 0 }];
  let editsThatMoved = 0;
  let moved = 0;
  for (let k = 2; k <= parents.length; k++) {
    if (how === 'every') {
      const next = layered(parents.slice(0, k));
      const n = movedBetween(pos, next).length;
      if (n) editsThatMoved++;
      moved += n;
      pos = next;
    } else pos = [...pos, placeNew(pos, parents[k - 1])];
  }
  const final = how === 'place' ? pos : layered(parents);
  const ys = final.map((p) => p.y);
  return { editsThatMoved, movedPerEdit: moved / (parents.length - 1), crossings: crossings(final, parents), height: Math.max(...ys) - Math.min(...ys) + NODE_H, tidyMove: how === 'tidy' ? movedBetween(pos, final).length : 0 };
}
let book = null;
export function bookModel() {
  if (book) return book;
  const builds = Array.from({ length: 50 }, (_, i) => grow(mulberry32(1100 + i), 81));
  book = {};
  for (const how of ['every', 'place', 'tidy']) {
    const rs = builds.map((p) => session(p, how));
    const avg = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
    book[how] = { editsThatMoved: avg('editsThatMoved'), movedPerEdit: avg('movedPerEdit'), crossings: avg('crossings'), height: avg('height'), tidyMove: avg('tidyMove') };
  }
  return book;
}

const SX = 0.22;
const SY = 0.3;
const PAD = 8;
function frameFor(mode) {
  const all = [];
  let s = start();
  while (s.pos.length < STEPS.length) {
    s = addStep(s, mode);
    all.push(...s.pos);
  }
  return { minY: Math.min(...all.map((p) => p.y)), maxY: Math.max(...all.map((p) => p.y)), maxX: Math.max(...all.map((p) => p.x)) };
}
const FRAMES = { broken: frameFor('broken'), fixed: frameFor('fixed') };

const label = (i) => `${i + 1} ${STEPS[i].name}`;
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fix1 = (n) => n.toFixed(1);
const px = (n) => `${Math.round(n).toLocaleString('en-US')} px`;
const shapeOf = (pos) => `${plural(rowsTall(pos), 'row')} tall with ${plural(crossings(pos), 'crossing')}`;

function drawing(s, frame, tidied) {
  const X = (p) => p.x * SX + PAD;
  const Y = (p) => (p.y - frame.minY) * SY + PAD;
  const w = frame.maxX * SX + NODE_W * SX + 2 * PAD;
  const h = (frame.maxY - frame.minY) * SY + NODE_H * SY + 2 * PAD;
  const nw = NODE_W * SX;
  const nh = NODE_H * SY;
  const moved = new Set(s.moved || []);
  const edges = segments(s.pos, PARENTS).map((e) => `<line x1="${X(e.a)}" y1="${Y(e.a)}" x2="${X(e.b)}" y2="${Y(e.b)}"></line>`).join('');
  const rings = crossingPoints(s.pos).map((c) => `<circle cx="${X(c).toFixed(1)}" cy="${Y(c).toFixed(1)}" r="5"></circle>`).join('');
  const ghosts = [...moved].map((i) => `<rect x="${X(s.before[i])}" y="${Y(s.before[i])}" width="${nw}" height="${nh}" rx="5" stroke-dasharray="4 3"></rect>`).join('');
  const node = (p, i) => {
    const tone = i === s.added ? 'dk-ok' : moved.has(i) ? (tidied ? 'dk-warn' : 'dk-bad') : 'dk-ink';
    const strong = tone !== 'dk-ink';
    const cx = X(p) + nw / 2;
    const cy = Y(p) + nh / 2;
    // Translucent, so an edge drawn through a step stays visible.
    return `<g class="${tone}"><rect x="${X(p)}" y="${Y(p)}" width="${nw}" height="${nh}" rx="5" fill="currentColor" fill-opacity="${strong ? 0.16 : 0.05}" stroke="currentColor" stroke-width="${strong ? 2.5 : 1.2}"></rect><rect x="${cx - 10}" y="${cy - 8}" width="20" height="16" rx="3" fill="var(--casebook-bg)"></rect><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="700" fill="currentColor">${i + 1}</text></g>`;
  };
  const cols = Math.max(...s.pos.map((p) => p.x)) / COL_W + 1;
  return {
    w,
    svg: `<svg viewBox="0 0 ${w} ${h}" class="dk-block dk-w-full dk-mt-10" role="img" aria-label="Workflow drawing: ${plural(s.pos.length, 'step')} in ${plural(cols, 'column')}, ${shapeOf(s.pos)}. The list below names each step.">
      <g class="dk-muted" stroke="currentColor" stroke-width="1.5">${edges}</g>
      <g class="${tidied ? 'dk-warn' : 'dk-bad'}" fill="none" stroke="currentColor" stroke-width="1.5">${ghosts}</g>
      ${s.pos.map(node).join('')}
      <g class="dk-bad" fill="none" stroke="currentColor" stroke-width="2">${rings}</g>
    </svg>`,
  };
}

const swatch = (cls, shape) => `<svg width="16" height="12" viewBox="0 0 16 12" class="${cls}" aria-hidden="true" focusable="false">${shape}</svg> `;
const box = (dash) => `<rect x="1" y="1" width="14" height="10" rx="2" fill="${dash ? 'none' : 'currentColor'}" fill-opacity=".16" stroke="currentColor" stroke-width="2"${dash ? ' stroke-dasharray="3 2"' : ''}></rect>`;

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  const last = STEPS.length - 1;
  let s = start();
  while (s.pos.length < ui.n) s = addStep(s, mode);
  let tidies = 0;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">Wanjiru builds an order workflow, adding ${last} steps one at a time after the trigger, 1 New order. ${fixed
      ? 'This editor puts each new step one column to the right of the step it follows, in the first free row, and moves nothing else. Tidy up runs the full layout once, when pressed.'
      : 'After every new step, this editor runs its auto-layout on the whole workflow: columns by longest path, each column sorted by the median row of its neighbours, then centred.'}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-10">${btn('Add the next step', 'data-add', true)}${btn('Add the rest', 'data-rest')}${fixed ? btn('Tidy up', 'data-tidy') : ''}${btn('Start again', 'data-reset')}</div>
    <div data-draw></div>
    <p class="dk-flex dk-wrap dk-gap-10 dk-items-center dk-m-t6 dk-fs-12 dk-muted">
      <span>${swatch('dk-ok', box(false))}just added</span>
      <span>${swatch(fixed ? 'dk-warn' : 'dk-bad', box(false))}${fixed ? 'moved by Tidy up' : 'moved by the layout'}</span>
      <span>${swatch(fixed ? 'dk-warn' : 'dk-bad', box(true))}where it was</span>
      <span>${swatch('dk-bad', '<circle cx="8" cy="6" r="4.5" fill="none" stroke="currentColor" stroke-width="2"></circle>')}edges crossing</span>
    </p>
    <ol data-list class="dk-m-t8 dk-fs-12 dk-lh-15"></ol>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15 dk-break"></div>
    <p data-tally class="dk-m-t8 dk-fs-12 dk-lh-15 dk-muted"></p>`;
  const $ = (sel) => vp.querySelector(sel);
  const moves = STEPS.map(() => 0);
  s.log.forEach((m) => m.forEach((i) => moves[i]++));

  const paint = () => {
    const seen = [...s.pos, ...(s.before || [])];
    const f = FRAMES[mode];
    const frame = { ...f, minY: Math.min(f.minY, ...seen.map((p) => p.y)), maxY: Math.max(f.maxY, ...seen.map((p) => p.y)) };
    const d = drawing(s, frame, s.added === -1);
    $('[data-draw]').innerHTML = d.svg;
    $('[data-draw] svg').style.maxWidth = `${Math.round(d.w * 1.3)}px`;
    $('[data-list]').innerHTML = s.pos.map((_, i) => {
      const after = STEPS[i].after.map((p) => String(p + 1));
      const note = moves[i] ? ` <strong class="dk-bad">moved ${plural(moves[i], 'time')}</strong>` : '';
      return `<li>${STEPS[i].name}${after.length ? `, after ${list(after)}` : ', the trigger'}${note}</li>`;
    }).join('');
    const t = tally(s.log);
    $('[data-tally]').textContent = fixed
      ? `So far: ${t.additions} of ${last} steps added, and other steps moved in ${t.editsThatMoved} of the additions. Tidy up pressed ${plural(tidies, 'time')}. Now ${shapeOf(s.pos)}.`
      : `So far: ${t.additions} of ${last} steps added. Other steps moved in ${t.editsThatMoved} of the additions, ${plural(t.moves, 'move')} in all, and the step added just before moved in ${t.previousMoved}. Now ${shapeOf(s.pos)}.`;
  };

  const say = (head, tone, rest = '') => { $('[data-out]').innerHTML = `${tone ? status(head, tone) : head}${rest ? ` <span class="dk-fw-400">${rest}</span>` : ''}`; };
  const addedText = () => {
    const k = s.added;
    const ps = STEPS[k].after;
    const from = list(ps.map(label));
    if (fixed) {
      const right = ps.reduce((a, p) => (s.pos[p].x > s.pos[a].x ? p : a));
      return `Added ${label(k)} after ${from}, one column to the right of ${ps.length > 1 ? label(right) : 'it'}, in the first free row.`;
    }
    const ran = `The layout ran again on ${s.pos.length === 2 ? 'both steps' : `all ${s.pos.length} steps`}`;
    if (!s.moved.length) return `Added ${label(k)} after ${from}. ${ran}.`;
    const prev = k > 1 && s.moved.includes(k - 1);
    if (prev && s.moved.length === 1) return `Added ${label(k)} after ${from}. ${ran} and moved ${label(k - 1)}, the step added just before.`;
    return `Added ${label(k)} after ${from}. ${ran} and moved ${list(s.moved.map((i) => String(i + 1)))}${prev ? `, including ${label(k - 1)}, the step added just before` : ''}.`;
  };
  const finish = (lead) => {
    const t = tally(s.log);
    const b = bookModel();
    if (!fixed) return say(`Other steps moved in ${t.editsThatMoved} of ${t.additions} additions, ${plural(t.moves, 'move')} in all.`, t.moves ? 'bad' : 'ok', `${lead} Across the ${t.additions} additions, the step added just before moved ${plural(t.previousMoved, 'time')}. It ends ${shapeOf(s.pos)}. In the book's model, where 50 people each add 80 nodes, laying out after every change moved other nodes in ${fix1(b.every.editsThatMoved)} of 80 edits, ${fix1(b.every.movedPerEdit)} nodes an edit, and ended ${px(b.every.height)} tall with ${fix1(b.every.crossings)} crossings.`);
    say(`No step moved in ${plural(t.additions, 'addition')}.`, t.moves ? 'bad' : 'ok', `${lead} It ends ${shapeOf(s.pos)}${tidies ? '' : ': press Tidy up to lay it out once'}. In the book's model, where 50 people each add 80 nodes, placing new nodes only also moved none, but ended ${px(b.place.height)} tall with ${fix1(b.place.crossings)} crossings. One tidy-up at the end moved ${fix1(b.tidy.tidyMove)} of 81 nodes, once, and gave ${px(b.tidy.height)} and ${fix1(b.tidy.crossings)} crossings.`);
  };
  const step = () => {
    s = addStep(s, mode);
    ui.n = s.pos.length;
    s.moved.forEach((i) => moves[i]++);
  };
  const full = () => say(`All ${STEPS.length} steps are in.`, '', 'Press Start again to build the workflow again.');

  $('[data-add]').addEventListener('click', () => {
    if (s.pos.length === STEPS.length) return full();
    step();
    paint();
    if (s.pos.length === STEPS.length) return finish(addedText());
    if (fixed || !s.moved.length) return say(fixed ? 'No other step moved.' : 'No other step moved this time.', 'ok', addedText());
    say(`${plural(s.moved.length, 'other step')} moved.`, 'bad', addedText());
  });
  $('[data-rest]').addEventListener('click', () => {
    if (s.pos.length === STEPS.length) return full();
    const from = s.pos.length + 1;
    while (s.pos.length < STEPS.length) step();
    paint();
    finish(from === STEPS.length ? `Added ${label(last)}.` : `Added steps ${from} to ${STEPS.length}.`);
  });
  if (fixed) $('[data-tidy]').addEventListener('click', () => {
    const before = shapeOf(s.pos);
    const next = tidyUp(s);
    if (!next.moved.length) return say('Tidy up found nothing to move.', '', 'Every step already sits where the layout puts it.');
    s = next;
    tidies++;
    paint();
    say(`Tidy up moved ${s.moved.length} of ${plural(s.pos.length, 'step')}, once.`, 'warn', `You pressed it, so the move is expected. ${before[0].toUpperCase()}${before.slice(1)} became ${shapeOf(s.pos)}. Steps added from now on are placed from here.`);
  });
  $('[data-reset]').addEventListener('click', () => {
    s = start();
    ui.n = 1;
    tidies = 0;
    moves.fill(0);
    paint();
    say('Back to one step, 1 New order.', '', 'Press Add the next step.');
  });

  paint();
  say(s.pos.length === 1 ? 'One step so far, 1 New order.' : `${plural(s.pos.length, 'step')} so far, rebuilt in this editor.`, '', 'Press Add the next step.');
}

export function initDemo(root) {
  const ui = { n: 1 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
