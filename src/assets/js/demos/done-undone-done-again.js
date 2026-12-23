import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Model ported from book chapter 99, sync-engines-and-client-databases.ts (v3.1.0).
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
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

export const HOT = 10;
export const LAG = 5;
export const STATUSES = ['Backlog', 'Todo', 'In progress', 'In review', 'Done'];
const LABELS = ['safari'];

export function apply(r, op) {
  if (op.kind === 'status') return { ...r, status: op.arg };
  if (op.kind === 'label') return { ...r, labels: r.labels | (1 << op.arg) };
  return { ...r, est: r.est + op.arg };
}

const same = (a, b) => a.status === b.status && a.labels === b.labels && a.est === b.est;
const FIELD = { status: 'status', label: 'labels', bump: 'est' };
const blank = () => Array.from({ length: HOT }, () => ({ status: 0, labels: 0, est: 0 }));
const replay = (rows, pending) => pending.reduce((rs, m) => rs.map((x, i) => (i === m.row ? apply(x, m) : x)), rows.map((x) => ({ ...x })));

function randomOp(rng, row) {
  const r = rng.next();
  return r < 0.3 ? { row, kind: 'status', arg: rng.int(0, 4) } : r < 0.65 ? { row, kind: 'label', arg: rng.int(0, 29) } : { row, kind: 'bump', arg: rng.int(1, 3) };
}

// Same draws in the same order as the chapter's sync(), so seed 991 gives its numbers.
export function randomTicks(rng, ticks) {
  return Array.from({ length: ticks }, () => {
    const tick = {};
    if (rng.next() < 0.25) tick.mine = randomOp(rng, rng.int(0, HOT - 1));
    if (rng.next() < 0.4) tick.theirs = randomOp(rng, rng.int(0, HOT - 1));
    return tick;
  });
}

// how: 'values' sends new values, 'replace' sends operations and replaces rows, 'rebase' replays pending operations.
export function simulate(ticks, how, start = blank(), watch = 0) {
  const copy = () => start.map((r) => ({ ...r }));
  const server = copy();
  const reference = copy();
  const confirmed = copy();
  let local = copy();
  let pending = [];
  let nextId = 1;
  const out = { renders: 0, mine: 0, theirs: 0, outOfStep: 0, vanished: 0, overwrites: 0, pointsLost: 0, frames: [] };
  for (let t = 0; t < ticks.length + LAG + 1; t++) {
    const { mine, theirs } = ticks[t] || {};
    const changed = new Set();
    if (mine) {
      const m = { ...mine, id: nextId++ };
      const after = apply(local[m.row], m);
      const f = FIELD[m.kind];
      pending.push({ ...m, sent: t, values: { [f]: after[f] } });
      local[m.row] = after;
      out.mine++;
    }
    if (theirs) {
      server[theirs.row] = apply(server[theirs.row], theirs);
      reference[theirs.row] = apply(reference[theirs.row], theirs);
      changed.add(theirs.row);
      out.theirs++;
    }
    let ack = 0;
    let acked = 0;
    for (const m of pending) {
      if (m.sent > t - LAG) break;
      const byOp = apply(server[m.row], m);
      const next = how === 'values' ? { ...server[m.row], ...m.values } : byOp;
      if (!same(next, byOp)) out.overwrites++;
      server[m.row] = next;
      reference[m.row] = apply(reference[m.row], m);
      changed.add(m.row);
      if (m.row === watch) acked++;
      ack = m.id;
    }
    pending = pending.filter((m) => m.id > ack);
    for (const r of changed) {
      confirmed[r] = { ...server[r] };
      if (how === 'values') {
        if (!pending.some((m) => m.row === r)) local[r] = { ...server[r] };
      } else if (how === 'replace') local[r] = { ...server[r] };
    }
    if (how === 'rebase') local = replay(confirmed, pending);
    const intended = replay(server, pending);
    const gone = (i) => pending.some((m) => m.row === i) && same(local[i], server[i]) && !same(local[i], intended[i]);
    out.renders++;
    if (local.some((x, i) => !same(x, intended[i]))) out.outOfStep++;
    if (local.some((x, i) => gone(i))) out.vanished++;
    out.frames.push({ t, mine: mine && mine.row === watch, theirs: theirs && theirs.row === watch, acked, shown: { ...local[watch] }, gone: gone(watch) });
  }
  out.pointsLost = reference.reduce((n, r, i) => n + r.est - server[i].est, 0);
  return out;
}

export const sync = (rng, how, ticks) => simulate(randomTicks(rng, ticks), how);

export const START = [{ status: 2, labels: 0, est: 3 }];
export const STORY = [{ mine: { row: 0, kind: 'status', arg: 4 } }, {}, { theirs: { row: 0, kind: 'label', arg: 0 } }];

export function playStory(how) {
  const r = simulate(STORY, how, START);
  const done = r.frames.filter((f) => f.shown.status === 4).length;
  return { ...r, done, goneAt: r.frames.filter((f) => f.gone).map((f) => f.t) };
}

const n = (x) => x.toLocaleString('en-US');
const labelNames = (bits) => LABELS.filter((_, i) => bits & (1 << i)).join(', ') || 'no labels';
const show = (row) => `${STATUSES[row.status]}, ${labelNames(row.labels)}, estimate ${row.est}`;

function happened(f) {
  const bits = [];
  if (f.mine) bits.push('Linnea marks the issue Done.');
  if (f.theirs) bits.push('Emeka\'s label "safari" arrives from the server.');
  if (f.acked) bits.push("The server confirms Linnea's edit.");
  return bits.join(' ') || 'Nothing new.';
}

function storyReport(how) {
  const r = playStory(how);
  const items = r.frames.map((f) => `<li class="dk-p-4-0 dk-border-t">Tick ${f.t}. ${happened(f)}<br><span class="dk-muted">Screen: ${show(f.shown)}</span>${f.gone ? ` ${status("Linnea's Done is gone", 'bad')}` : ''}</li>`).join('');
  const verdict = r.goneAt.length
    ? status(`Linnea's Done vanished in ${r.goneAt.length} of ${r.renders} renders, then came back when the server confirmed it.`, 'bad')
    : status(`Linnea's Done stayed on screen in all ${r.done} renders after she made it, and Emeka's label showed up as soon as it arrived.`, 'ok');
  return `
    <p class="dk-m-0">${verdict}</p>
    <ul class="dk-list-none dk-m-t8 dk-p-0 dk-fw-400 dk-break">${items}</ul>`;
}

function randomReport(how) {
  const r = sync(mulberry32(991), how, 2000);
  const line = `Her own edit vanished from the screen in ${n(r.vanished)} of ${n(r.renders)} renders.`;
  return `
    <p class="dk-m-0 dk-fw-400">In 2,000 ticks Linnea made ${n(r.mine)} edits to 10 busy issues, and other people made ${n(r.theirs)} edits to the same issues. The server confirms each of hers ${LAG} ticks after she makes it.</p>
    <p class="dk-m-t6">${status(line, r.vanished ? 'bad' : 'ok')}</p>
    <p class="dk-m-t6 dk-fw-400">The screen differed from the server's rows plus her pending edits in ${n(r.outOfStep)} renders. Edits overwritten on the server: ${n(r.overwrites)}.</p>`;
}

function setup(vp, how) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">Linnea's tracker sends each edit to the server as an operation and shows it at once. The screen renders once a tick. ${how === 'rebase'
      ? "When other people's changes arrive, it takes the server's rows and replays her edits the server hasn't confirmed yet on top."
      : "When other people's changes arrive, it replaces each changed row with the server's copy."}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">
      ${btn("Play Linnea's edit", 'data-run', true)}
      ${btn('Run 2,000 ticks', 'data-random')}
    </div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out role="status"></div>`;
  const out = vp.querySelector('[data-out]');
  vp.querySelector('[data-run]').addEventListener('click', () => { out.innerHTML = storyReport(how); });
  vp.querySelector('[data-random]').addEventListener('click', () => { out.innerHTML = randomReport(how); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'replace'),
    renderFixed: (vp) => setup(vp, 'rebase'),
  });
}
