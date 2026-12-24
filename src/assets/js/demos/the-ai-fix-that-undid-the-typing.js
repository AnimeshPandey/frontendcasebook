import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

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

// The book's model, draw for draw, so its counts match.
export function aiEdits(rng, n) {
  return Array.from({ length: n }, () => {
    const lines = rng.int(120, 600);
    const hunks = [];
    let at = rng.int(0, 40);
    for (let h = rng.int(1, 6); h > 0 && at < lines - 10; h--) {
      const len = rng.int(1, 8);
      hunks.push({ start: at, end: at + len, added: rng.int(1, 10) });
      at += len + rng.int(5, 80);
    }
    const seconds = rng.int(4, 40);
    const user = [];
    for (let t = rng.int(0, 12); t < seconds; t += rng.int(3, 12)) {
      const near = hunks[rng.int(0, hunks.length - 1)];
      const pos = rng.next() < 0.3 ? Math.max(0, near.start + rng.int(-5, 5)) : rng.int(0, lines - 1);
      user.push({ at: pos, kind: ['insert', 'delete', 'change'][rng.int(0, 2)] });
    }
    return { lines, hunks, seconds, user, ambiguous: hunks.map(() => rng.next() < 0.05) };
  });
}

export const APPLY = { replace: 0, line: 1, search: 2, merge: 3 };
const inside = (u, h) => u.at >= h.start && u.at < h.end;
const shift = (u) => (u.kind === 'insert' ? 1 : u.kind === 'delete' ? -1 : 0);

export function apply(e, how) {
  const r = { lost: how === APPLY.replace ? e.user.length : 0, wrong: 0, failed: 0, conflicts: 0 };
  e.hunks.forEach((h, i) => {
    const touched = e.user.filter((u) => inside(u, h)).length;
    if (how === APPLY.line) {
      if (e.user.filter((u) => u.at < h.start).reduce((s, u) => s + shift(u), 0) !== 0) r.wrong++;
      else r.lost += touched;
    }
    if (how === APPLY.search && (e.ambiguous[i] || e.user.some((u) => u.at >= h.start - 1 && u.at <= h.end))) r.failed++;
    if (how === APPLY.merge && touched > 0) r.conflicts++;
  });
  return r;
}

export function applying(es, how) {
  const sum = { lost: 0, wrong: 0, failed: 0, conflicts: 0, userEdits: 0, hunks: 0 };
  for (const e of es) {
    const r = apply(e, how);
    for (const k of ['lost', 'wrong', 'failed', 'conflicts']) sum[k] += r[k];
    sum.userEdits += e.user.length;
    sum.hunks += e.hunks.length;
  }
  return sum;
}

let EDITS;
export const bookRun = (how) => applying((EDITS ??= aiEdits(mulberry32(107), 1000)), APPLY[how]);

// Minimal line diff; hunk positions are in the old lines.
export function diffHunks(a, b) {
  const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hunks = [];
  let cur = null;
  let i = 0;
  let j = 0;
  const open = () => (cur ??= { at: i, remove: 0, insert: [] });
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j] && L[i][j] === L[i + 1][j + 1] + 1) {
      if (cur) hunks.push(cur);
      cur = null;
      i++;
      j++;
    } else if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) {
      open().remove++;
      i++;
    } else {
      open().insert.push(b[j]);
      j++;
    }
  }
  if (cur) hunks.push(cur);
  return hunks;
}

const overlaps = (x, y) => x.at === y.at || (x.at < y.at + y.remove && y.at < x.at + x.remove);

function side(base, lo, hi, hunks) {
  const out = [];
  let pos = lo;
  for (const h of hunks) {
    out.push(...base.slice(pos, h.at), ...h.insert);
    pos = h.at + h.remove;
  }
  return [...out, ...base.slice(pos, hi)];
}

// Overlapping hunks form one region; differing sides conflict.
export function merge3(base, mine, theirs) {
  const all = [
    ...diffHunks(base, mine).map((h) => ({ ...h, side: 'mine' })),
    ...diffHunks(base, theirs).map((h) => ({ ...h, side: 'theirs' })),
  ].sort((x, y) => x.at - y.at);
  const regions = [];
  for (const h of all) {
    const r = regions.at(-1);
    if (r && r.hunks.some((g) => overlaps(g, h))) {
      r.hunks.push(h);
      r.hi = Math.max(r.hi, h.at + h.remove);
    } else regions.push({ lo: h.at, hi: h.at + h.remove, hunks: [h] });
  }
  const segments = [];
  let pos = 0;
  for (const { lo, hi, hunks } of regions) {
    if (lo > pos) segments.push({ type: 'same', lines: base.slice(pos, lo) });
    const m = hunks.filter((h) => h.side === 'mine');
    const t = hunks.filter((h) => h.side === 'theirs');
    const ml = side(base, lo, hi, m);
    const tl = side(base, lo, hi, t);
    if (!t.length) segments.push({ type: 'mine', lines: ml, hunks });
    else if (!m.length) segments.push({ type: 'theirs', lines: tl, hunks });
    else if (ml.join('\n') === tl.join('\n')) segments.push({ type: 'both', lines: ml, hunks });
    else segments.push({ type: 'conflict', mine: ml, theirs: tl, base: base.slice(lo, hi), hunks });
    pos = hi;
  }
  if (pos < base.length) segments.push({ type: 'same', lines: base.slice(pos) });
  return { segments, conflicts: segments.filter((s) => s.type === 'conflict').length };
}

export function conflictLines(s, names = { mine: 'mine', theirs: 'theirs' }, diff3 = false) {
  const tag = (lines, t) => lines.map((text) => ({ text, tag: t }));
  return [
    { text: `<<<<<<< ${names.mine}`, tag: 'marker' },
    ...tag(s.mine, 'conflict'),
    ...(diff3 ? [{ text: `||||||| ${names.base}`, tag: 'marker' }, ...tag(s.base, 'conflict')] : []),
    { text: '=======', tag: 'marker' },
    ...tag(s.theirs, 'conflict'),
    { text: `>>>>>>> ${names.theirs}`, tag: 'marker' },
  ];
}

// The book challenge's output format.
export function merged(base, mine, theirs) {
  const { segments, conflicts } = merge3(base, mine, theirs);
  return { lines: segments.flatMap((s) => (s.type === 'conflict' ? conflictLines(s).map((l) => l.text) : s.lines)), conflicts };
}

export const READ = [
  'export function basketTotal(items) {',
  '  let total = 0;',
  '  for (const item of items) {',
  '    total += item.price;',
  '  }',
  "  return 'Total: ' + total;",
  '}',
];
export const MODEL = [
  "import { money } from './money.js';",
  '',
  'export function basketTotal(items) {',
  '  let total = 0;',
  '  for (const item of items) {',
  '    total += item.price * item.qty;',
  '  }',
  "  return 'Total: ' + money(total);",
  '}',
];
export const TYPED = [
  'export function basketTotal(items) {',
  "  if (items.length === 0) return 'Your basket is empty';",
  '  let total = 0;',
  '  for (const item of items) {',
  '    total += item.price;',
  '  }',
  "  return 'Total to pay: ' + total;",
  '}',
];

const NAMES = { mine: 'Delphine', theirs: 'the model', base: 'what the model read' };

function bag(lines) {
  const m = new Map();
  for (const l of lines) m.set(l, (m.get(l) || 0) + 1);
  return {
    has(l) {
      if (!m.get(l)) return false;
      m.set(l, m.get(l) - 1);
      return true;
    },
  };
}

export function applyEdit(how, base, now, model, { diff3 = false } = {}) {
  const hunks = diffHunks(base, model);
  const mineHunks = diffHunks(base, now);
  const typed = mineHunks.flatMap((h) => h.insert);
  const r = { hunks: hunks.length, edits: mineHunks.length, lost: [], wrong: [], failed: [], conflicts: 0 };
  let out;
  if (how === 'replace') {
    out = [...model];
    r.lost = merge3(base, now, model).segments.filter((s) => s.type === 'mine' || s.type === 'conflict').flatMap((s) => s.hunks.filter((h) => h.side === 'mine'));
  }
  if (how === 'line') {
    out = [...now];
    let off = 0;
    const placed = mineHunks.map((t) => {
      const p = { at: t.at + off, remove: t.insert.length, edit: t };
      off += t.insert.length - t.remove;
      return p;
    });
    for (const h of [...hunks].reverse()) {
      const moved = mineHunks.filter((t) => t.at + t.remove <= h.at).reduce((s, t) => s + t.insert.length - t.remove, 0);
      const removed = out.splice(h.at, h.remove, ...h.insert);
      if (moved !== 0) r.wrong.unshift({ meant: h.at, removed });
    }
    r.lost = placed.filter((p) => hunks.some((h) => overlaps(p, h))).map((p) => p.edit);
  }
  if (how === 'search') {
    out = [...now];
    for (const h of hunks) {
      const lo = Math.max(0, h.at - 1);
      const hi = Math.min(base.length, h.at + h.remove + 1);
      const find = base.slice(lo, hi);
      const hits = [];
      for (let p = 0; find.length && p + find.length <= out.length; p++) if (find.every((l, k) => out[p + k] === l)) hits.push(p);
      if (hits.length !== 1) r.failed.push({ find, hits: hits.length });
      else out.splice(hits[0], find.length, ...base.slice(lo, h.at), ...h.insert, ...base.slice(h.at + h.remove, hi));
    }
  }
  let lines;
  if (how === 'merge') {
    const m = merge3(base, now, model);
    r.conflicts = m.conflicts;
    lines = m.segments.flatMap((s) => (s.type === 'conflict' ? conflictLines(s, NAMES, diff3)
      : s.lines.map((text) => ({ text, tag: { same: 'same', mine: 'typed', theirs: 'model', both: 'model' }[s.type] }))));
  } else {
    const t = bag(typed);
    const ins = bag(hunks.flatMap((h) => h.insert));
    lines = out.map((text) => ({ text, tag: t.has(text) ? 'typed' : ins.has(text) ? 'model' : 'same' }));
  }
  r.lines = lines;
  return r;
}

const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const n = (x) => x.toLocaleString('en-US');
const plural = (x, one, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const GUTTER = { same: ' ', model: 'M', typed: 'D', conflict: '!', marker: '!' };
const TONE = { model: 'dk-c-accent-ink', typed: 'dk-ok', conflict: 'dk-warn', marker: 'dk-warn dk-fw-700' };
const PRE = 'dk-m-t6 dk-p-8 dk-r-6 dk-bg-surface-2 dk-mono dk-fs-12 dk-lh-15 dk-pre-wrap dk-break';

export const METHODS = {
  replace: { label: "Write the model's file over the open one", mode: 'broken' },
  line: { label: 'Patch by line number', mode: 'broken' },
  merge: { label: 'Three-way merge from the version the model read', mode: 'fixed' },
  search: { label: "Search for each change's text and replace it", mode: 'fixed' },
};

function modelDiff() {
  const rows = [];
  let pos = 0;
  for (const h of diffHunks(READ, MODEL)) {
    rows.push(...READ.slice(pos, h.at).map((l) => `  ${esc(l)}`));
    rows.push(...READ.slice(h.at, h.at + h.remove).map((l) => `<span class="dk-bad">- ${esc(l)}</span>`));
    rows.push(...h.insert.map((l) => `<span class="dk-ok">+ ${esc(l)}</span>`));
    pos = h.at + h.remove;
  }
  rows.push(...READ.slice(pos).map((l) => `  ${esc(l)}`));
  return rows.join('\n');
}

function listing(lines) {
  const w = String(lines.length).length;
  return lines.map((l, i) => {
    const row = `${String(i + 1).padStart(w)} ${GUTTER[l.tag]} ${esc(l.text)}`;
    return l.tag === 'same' ? row : `<span class="${TONE[l.tag]}">${row}</span>`;
  }).join('\n');
}

function verdict(how, r) {
  const gone = r.lost.length;
  const edits = plural(r.edits, 'edit');
  if (how === 'replace') {
    if (r.edits === 0) return [status('Nothing changed while the model wrote, so replacing the file lost nothing.', 'ok'), ''];
    return [status(`Replacing the file lost ${gone} of the ${edits} made while the model wrote.`, gone ? 'bad' : 'ok'), gone
      ? `The editor showed only the model's ${r.hunks} changes, so nothing said ${gone === 1 ? 'an edit was' : 'edits were'} being undone.`
      : 'The model had made the same changes.'];
  }
  if (how === 'line') {
    const w = r.wrong.length;
    return [status(`${w} of the model's ${r.hunks} changes landed on the wrong lines${gone ? `, and ${gone} of the ${edits} made meanwhile ${gone === 1 ? 'was' : 'were'} overwritten` : ''}.`, w || gone ? 'bad' : 'ok'), w
      ? 'Lines added or deleted above a change moved it, and the patch still used the line numbers of the file the model read.' : ''];
  }
  if (how === 'search') {
    const f = r.failed.length;
    return [status(`${f} of the model's ${r.hunks} changes failed to apply, and no edit was lost.`, f ? 'warn' : 'ok'), f
      ? "A failed change's text was no longer in the file exactly once. The editor has to ask again with more context, or merge." : ''];
  }
  return [status(r.conflicts ? `No edit was lost, and ${plural(r.conflicts, 'conflict')} ${r.conflicts === 1 ? 'is' : 'are'} shown to settle.` : 'No edit was lost, and nothing conflicted.', 'ok'), r.conflicts
    ? 'A conflict is a place both sides changed. The merge shows both versions and lets the person choose.' : ''];
}

function bookLine(how) {
  const b = bookRun(how);
  const parts = [`${n(b.lost)} of ${n(b.userEdits)} of the person's edits lost`, `${n(b.wrong)} of ${n(b.hunks)} hunks applied to the wrong lines`, `${n(b.failed)} hunks failed to apply`, `${n(b.conflicts)} conflicts shown`];
  return `<p class="dk-m-t10 dk-fs-12 dk-muted">The same way on the book's 1,000 AI edits, while the person kept typing: ${parts.join('; ')}.</p>`;
}

function setup(vp, mode, state) {
  const opts = Object.entries(METHODS).filter(([, m]) => m.mode === mode);
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Delphine asks the editor's AI to count quantities and show the total as money. 0 s: the editor sends the file. 6 s: Delphine adds a line for an empty basket. 15 s: Delphine changes "Total: " to "Total to pay: ". 21 s: the model's version arrives.</p>
    <p class="dk-m-t10 dk-fs-13 dk-fw-700">The model's edit, as the editor shows it</p>
    <pre class="${PRE}">${modelDiff()}</pre>
    <label class="dk-block dk-m-t10 dk-fs-13 dk-fw-700" for="aed-now">The file now, with Delphine's two edits. Change anything you like.</label>
    <textarea id="aed-now" rows="9" spellcheck="false" class="dk-w-full dk-border-box dk-mt-4 dk-p-8 dk-r-6 dk-border dk-bg dk-ink dk-mono dk-fs-12 dk-lh-15" data-now></textarea>
    <div class="dk-mt-8 dk-flex dk-wrap dk-items-center dk-gap-8">
      <label class="dk-fs-13" for="aed-how">How the editor applies it</label>
      <select id="aed-how" class="dk-font-inherit dk-max-w-full dk-min-w-0 dk-p-4-8 dk-r-6 dk-border dk-bg dk-ink" data-how>${opts.map(([k, m]) => `<option value="${k}"${k === state.how[mode] ? ' selected' : ''}>${m.label}</option>`).join('')}</select>
    </div>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer dk-accent" data-diff3-row><input type="checkbox" data-diff3${state.diff3 ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">Show what the model read inside each conflict (diff3 style)</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn("Apply the model's edit", 'data-run', true)}${btn("Put Delphine's file back", 'data-reset')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;

  const $ = (s) => vp.querySelector(s);
  const now = $('[data-now]');
  const out = $('[data-out]');
  const detail = $('[data-detail]');
  now.value = state.now;
  const sync = () => {
    $('[data-diff3-row]').hidden = state.how[mode] !== 'merge';
  };
  const clear = () => {
    out.textContent = '';
    detail.innerHTML = '';
  };
  const run = () => {
    const how = state.how[mode];
    const r = applyEdit(how, READ, now.value.split('\n'), MODEL, { diff3: state.diff3 });
    const [head, why] = verdict(how, r);
    out.innerHTML = `${head} ${why}`;
    const bad = (label, lines) => (lines.length ? `<p class="dk-m-t8">${label}</p><pre class="${PRE}"><span class="dk-bad">${lines.map(esc).join('\n')}</span></pre>` : '');
    const undone = r.lost.flatMap((h) => (h.insert.length ? h.insert.map((l) => `gone: ${l}`) : READ.slice(h.at, h.at + h.remove).map((l) => `back: ${l}`)));
    detail.innerHTML = `
      <p class="dk-m-t8 dk-fw-700">The file after the edit</p>
      <pre class="${PRE}">${listing(r.lines)}</pre>
      <p class="dk-m-t4 dk-fs-12 dk-muted">M the model's change. D typed while the model wrote. ! a conflict to settle.</p>
      ${bad('Edits made while the model wrote, and now undone:', undone)}
      ${bad('Overwritten by changes that landed on the wrong lines:', r.wrong.flatMap((w) => w.removed.map((l) => `overwritten: ${l}`)))}
      ${bookLine(how)}`;
  };

  $('[data-how]').addEventListener('change', (e) => {
    state.how[mode] = e.target.value;
    sync();
    clear();
  });
  $('[data-diff3]').addEventListener('change', (e) => {
    state.diff3 = e.target.checked;
    if (out.textContent) run();
  });
  now.addEventListener('input', () => {
    state.now = now.value;
    clear();
  });
  $('[data-run]').addEventListener('click', run);
  $('[data-reset]').addEventListener('click', () => {
    state.now = TYPED.join('\n');
    now.value = state.now;
    clear();
    out.textContent = "Delphine's file is back, with her two edits. Apply the model's edit to run it again.";
  });
  sync();
}

export function initDemo(root) {
  const state = { how: { broken: 'replace', fixed: 'merge' }, now: TYPED.join('\n'), diff3: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', state),
    renderFixed: (vp) => setup(vp, 'fixed', state),
  });
}
