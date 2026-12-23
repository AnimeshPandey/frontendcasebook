import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SONGS = ['Anthem', 'Ballad', 'Chorus', 'Drift', 'Echo', 'Fade', 'Glow', 'Haze'];

export function moveItem(ids, from, to) {
  const next = [...ids];
  const [id] = next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

export function isPermutation(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

// Broken: every hover rewrites the list, removing at the index the drag began at.
export function createLiveReorder(initial) {
  let ids = [...initial];
  let id = null;
  let from = null;
  let at = null;
  const end = () => { id = null; from = null; at = null; };
  return {
    get ids() { return ids; },
    get view() { return ids; },
    get dragging() { return id; },
    get at() { return at; },
    beginDrag(x) {
      const i = ids.indexOf(x);
      if (i < 0) return;
      id = x; from = i; at = i;
    },
    hoverAt(i) {
      if (id === null || i === at || i < 0 || i >= ids.length) return;
      const next = [...ids];
      next.splice(from, 1);
      next.splice(i, 0, id);
      ids = next;
      at = i;
    },
    drop: end,
    cancel: end,
  };
}

// Fixed, the book's controller: hover only stores a target, the list changes once on drop.
export function createReorderController(initial) {
  let ids = [...initial];
  let id = null;
  let from = null;
  let at = null;
  const end = () => { id = null; from = null; at = null; };
  return {
    get ids() { return ids; },
    get view() { return id === null ? ids : moveItem(ids, from, at); },
    get dragging() { return id; },
    get at() { return at; },
    beginDrag(x) {
      const i = ids.indexOf(x);
      if (i < 0) return;
      id = x; from = i; at = i;
    },
    hoverAt(i) {
      if (id === null || i < 0 || i >= ids.length) return;
      at = i;
    },
    drop() {
      if (id !== null) ids = moveItem(ids, from, at);
      end();
    },
    cancel: end,
  };
}

// One hover per row passed, the way a pointer or the arrow keys deliver them.
export function playDrag(ctl, id, to, finish = 'drop') {
  ctl.beginDrag(id);
  if (ctl.dragging === null) return [];
  const steps = [{ label: `pick up ${id}`, order: [...ctl.view] }];
  for (let i = ctl.at; i !== to;) {
    i += Math.sign(to - i);
    ctl.hoverAt(i);
    steps.push({ label: `over row ${i + 1}`, order: [...ctl.view] });
  }
  if (finish === 'drop') ctl.drop();
  else ctl.cancel();
  steps.push({ label: finish === 'drop' ? 'drop' : 'Escape', order: [...ctl.ids] });
  return steps;
}

export function audit(before, after) {
  const count = new Map();
  for (const x of after) count.set(x, (count.get(x) || 0) + 1);
  return {
    rows: after.length,
    distinct: count.size,
    gone: before.filter((x) => !count.has(x)),
    extra: [...count].filter(([, n]) => n > 1).map(([id, n]) => ({ id, n })),
    ok: isPermutation(before, after),
  };
}

export const letters = (ids) => ids.map((s) => s[0]).join(' ');

function verdict(a) {
  if (a.ok) return status(`${a.rows} rows, ${a.distinct} different songs: every song once.`, 'ok');
  const parts = [`${a.rows} rows, ${a.distinct} different songs.`];
  if (a.gone.length) parts.push(`Gone: ${a.gone.join(', ')}.`);
  for (const e of a.extra) parts.push(`${e.id} is in the list ${e.n} times.`);
  return status(parts.join(' '), 'bad');
}

// The case look restyles token-styled buttons, so the box sits on the li.
const BOX = 'margin:0;border:2px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface);color:var(--casebook-ink);';
const ROW = 'display:flex;align-items:center;gap:6px;width:100%;min-height:44px;box-sizing:border-box;margin:0;padding:4px 10px 4px 2px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:14px;line-height:1.3;text-align:left;cursor:grab;user-select:none;-webkit-user-select:none;overflow-wrap:anywhere;';
const DUP = 'border-color:var(--casebook-critical);';
const LIFTED = 'border:2px dashed var(--casebook-accent);background:var(--casebook-surface-2);';
// Only the handle opts out of panning, so a phone can still scroll past the list.
const GRIP = 'flex:none;display:inline-flex;align-items:center;justify-content:center;width:32px;min-height:36px;touch-action:none;color:var(--casebook-ink-muted);font-size:18px;';
const MONO = 'font-family:var(--mono, monospace);font-size:12px;';
// No token colours inline, or the case look restyles these as big buttons.
const MOVE = 'flex:none;width:44px;min-height:44px;margin:0;padding:0;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;font-size:16px;cursor:pointer;';

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const make = fixed ? createReorderController : createLiveReorder;
  let ctl = make(SONGS);
  let pointer = null;
  let keyboard = false;

  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Eight songs, with Drift fourth. ${fixed
      ? 'This version only previews where the song will land while you drag. The list itself changes once, on drop, and Escape leaves it as it was.'
      : 'This version rewrites the list on every row the song passes: it takes out the song at the index where the drag began, then puts the dragged song in at the new row.'}</p>
    <div class="dk-mt-8" style="display:flex;flex-wrap:wrap;gap:8px;">
      ${btn('Drag Drift to the end', 'data-run', true)}
      ${btn('Drag two rows, then Escape', 'data-escape')}
      ${btn('Reset the playlist', 'data-reset')}
    </div>
    <p id="reorder-help" style="margin:10px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Drag a song by its ≡ handle, or focus it and press Space. The arrow keys move it, Space drops it and Escape cancels.${fixed ? ' The ↑ and ↓ buttons move a song one row with a single tap.' : ''} In the order line, each song is its first letter.</p>
    <ol data-list aria-label="Playlist" style="list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px;"></ol>
    <div data-out role="status" aria-live="polite" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;

  const list = vp.querySelector('[data-list]');
  const out = vp.querySelector('[data-out]');
  const say = (text) => { out.innerHTML = `<p style="margin:0;">${text}</p>`; };
  const where = () => `${ctl.dragging}, position ${ctl.at + 1} of ${ctl.ids.length}.`;

  const paint = (focusAt = null) => {
    const view = ctl.view;
    const count = new Map();
    for (const x of view) count.set(x, (count.get(x) || 0) + 1);
    list.innerHTML = view.map((song, i) => {
      const lifted = ctl.dragging !== null && i === ctl.at;
      const n = count.get(song);
      const move = (d, off) => `<button type="button" data-move="${d}" data-i="${i}" aria-label="Move ${song} ${d}"${off ? ' disabled' : ''} style="${MOVE}">${d === 'up' ? '↑' : '↓'}</button>`;
      const moves = fixed ? move('up', i === 0) + move('down', i === view.length - 1) : '';
      return `<li style="${BOX}display:flex;align-items:center;gap:4px;padding-right:${fixed ? 4 : 0}px;${n > 1 ? DUP : ''}${lifted ? LIFTED : ''}"><button type="button" data-row="${i}" aria-describedby="reorder-help"${lifted ? ' aria-pressed="true"' : ''} style="${ROW}flex:1;min-width:0;"><span data-grip aria-hidden="true" style="${GRIP}">≡</span><span>${i + 1}. ${song}${n > 1 ? `<span class="dk-bad"> (in the list ${n} times)</span>` : ''}</span></button>${moves}</li>`;
    }).join('');
    if (focusAt !== null) list.querySelectorAll('[data-row]')[focusAt]?.focus();
  };

  const report = (lead, steps = null, note = '') => {
    const trace = steps
      ? `<ol style="list-style:none;margin:6px 0 0;padding:0;${MONO}">${steps.map((s) => `<li style="margin:0;">${s.label}: ${letters(s.order)}</li>`).join('')}</ol><p style="margin:6px 0 0;">${note}</p>`
      : '';
    out.innerHTML = `<p style="margin:0;">${lead}</p>${trace}<p style="margin:6px 0 0;">Order now: <strong style="${MONO}">${letters(ctl.ids)}</strong>. ${verdict(audit(SONGS, ctl.ids))}</p>`;
  };

  const onEsc = (e) => { if (e.key === 'Escape') end('cancel'); };
  const release = () => {
    if (pointer !== null && list.hasPointerCapture(pointer)) list.releasePointerCapture(pointer);
    pointer = null;
    keyboard = false;
    document.removeEventListener('keydown', onEsc);
  };

  function end(finish) {
    const id = ctl.dragging;
    if (id === null) return;
    const target = ctl.at;
    const wasKeyboard = keyboard;
    if (finish === 'drop') ctl.drop();
    else ctl.cancel();
    release();
    const at = finish === 'drop' ? target : ctl.ids.indexOf(id);
    paint(wasKeyboard ? at : null);
    const n = ctl.ids.length;
    report(finish === 'drop' ? `Dropped ${id} at position ${at + 1} of ${n}.` : `Cancelled. ${id} is at position ${at + 1} of ${n}.`);
  }

  const script = (to, finish) => {
    release();
    ctl = make(SONGS);
    const steps = playDrag(ctl, 'Drift', to, finish);
    paint();
    const note = !fixed
      ? 'Each line is the list itself, rewritten on that hover.'
      : `The lines during the drag are only a preview. The list itself ${finish === 'drop' ? 'changed once, at the drop' : 'never changed'}.`;
    report(finish === 'drop' ? `Drift dragged from position 4 to ${to + 1}, one row at a time.` : 'Drift dragged down two rows, then Escape pressed.', steps, note);
  };

  vp.querySelector('[data-run]').addEventListener('click', () => script(SONGS.length - 1, 'drop'));
  vp.querySelector('[data-escape]').addEventListener('click', () => script(5, 'cancel'));
  vp.querySelector('[data-reset]').addEventListener('click', () => {
    release();
    ctl = make(SONGS);
    paint();
    report('Playlist reset.');
  });

  const rowAt = (y) => {
    const rows = list.children;
    for (let i = 0; i < rows.length; i++) if (y < rows[i].getBoundingClientRect().bottom) return i;
    return rows.length - 1;
  };

  list.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-row]');
    if (!b || ctl.dragging !== null || e.button !== 0) return;
    if (e.pointerType !== 'mouse' && !e.target.closest('[data-grip]')) return;
    ctl.beginDrag(ctl.view[Number(b.dataset.row)]);
    pointer = e.pointerId;
    list.setPointerCapture(pointer);
    document.addEventListener('keydown', onEsc);
    paint();
    say(`Picked up ${where()}`);
  });
  list.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer || ctl.dragging === null) return;
    const i = rowAt(e.clientY);
    if (i === ctl.at) return;
    ctl.hoverAt(i);
    paint();
    say(where());
  });
  list.addEventListener('pointerup', (e) => {
    if (e.pointerId !== pointer) return;
    const r = list.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top - 40 || e.clientY > r.bottom + 40;
    end(outside ? 'cancel' : 'drop');
  });
  list.addEventListener('pointercancel', (e) => { if (e.pointerId === pointer) end('cancel'); });

  list.addEventListener('click', (e) => {
    const m = e.target.closest('[data-move]');
    if (!m || ctl.dragging !== null) return;
    const i = Number(m.dataset.i);
    const id = ctl.view[i];
    const to = i + (m.dataset.move === 'up' ? -1 : 1);
    ctl.beginDrag(id);
    ctl.hoverAt(to);
    ctl.drop();
    paint();
    (list.querySelector(`[data-move="${m.dataset.move}"][data-i="${to}"]:not([disabled])`) || list.querySelectorAll('[data-row]')[to])?.focus();
    report(`Moved ${id} to position ${to + 1} of ${ctl.ids.length}.`);
  });

  list.addEventListener('keydown', (e) => {
    const b = e.target.closest('[data-row]');
    if (!b) return;
    const pick = e.key === ' ' || e.key === 'Enter';
    if (ctl.dragging === null) {
      if (!pick) return;
      e.preventDefault();
      ctl.beginDrag(ctl.view[Number(b.dataset.row)]);
      keyboard = true;
      paint(ctl.at);
      say(`Picked up ${where()} The arrow keys move it, Space drops it, Escape cancels.`);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      ctl.hoverAt(ctl.at + (e.key === 'ArrowDown' ? 1 : -1));
      paint(ctl.at);
      say(where());
    } else if (pick) {
      e.preventDefault();
      end('drop');
    } else if (e.key === 'Escape') {
      e.preventDefault();
      end('cancel');
    } else if (e.key === 'Tab') {
      end('drop');
    }
  });

  paint();
  report('Eight songs, each in the list once.');
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
