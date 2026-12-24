import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ROWS = 50000;
export const TX_MS = 1.5;
export const ROW_MS = 0.02;
export const BROKEN_BATCH = 1;
export const FIXED_BATCH = 500;
export const BATCHES = [1, 50, 500, 5000, 50000];
export const SPEED = 20;

// The book's writeRows, unchanged, so the numbers match chapter 99.
export function writeRows(rows, batch) {
  const transactions = Math.ceil(rows / batch);
  return { transactions, ms: transactions * TX_MS + rows * ROW_MS, readWaitMs: TX_MS + Math.min(batch, rows) * ROW_MS, redo: Math.min(batch, rows) };
}

export function split(rows, batch) {
  const w = writeRows(rows, batch);
  return { commitMs: w.transactions * TX_MS, rowMs: rows * ROW_MS, ms: w.ms };
}

// A row counts once its transaction has committed.
export function rowsWrittenBy(t, rows, batch) {
  const full = Math.floor(rows / batch);
  const per = TX_MS + batch * ROW_MS;
  const k = Math.min(full, Math.floor(t / per + 1e-9));
  if (k < full || rows === full * batch) return k * batch;
  return t + 1e-9 >= writeRows(rows, batch).ms ? rows : k * batch;
}

export const n = (x) => x.toLocaleString('en-US');
const count = (x, word) => `${n(x)} ${word}${x === 1 ? '' : 's'}`;
export const sec = (ms) => `${(ms / 1000).toFixed(ms >= 10000 ? 1 : 2)} s`;
export const msText = (ms) => `${ms.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ms`;

function summary(batch, fixed) {
  const s = split(ROWS, batch);
  const w = writeRows(ROWS, batch);
  return `${status(`Search opened after ${sec(s.ms)}.`, fixed ? 'ok' : 'bad')} ${n(w.transactions)} commits took ${sec(s.commitMs)}, and writing the rows took ${sec(s.rowMs)}.`;
}

function details(batch) {
  const w = writeRows(ROWS, batch);
  return `<ul class="dk-list-none dk-m-t8 dk-p-0">
      <li class="dk-p-4-0 dk-border-t">Transactions: ${n(w.transactions)}</li>
      <li class="dk-p-4-0 dk-border-t">Longest a search waits behind a write: ${msText(w.readWaitMs)}</li>
      <li class="dk-p-4-0 dk-border-t dk-border-b">Rows written again if the tab closes mid-sync: ${n(w.redo)}</li>
    </ul>`;
}

function compare(batch) {
  const rows = BATCHES.map((b) => {
    const w = writeRows(ROWS, b);
    const here = b === batch ? ' dk-fw-600' : '';
    return `<li class="dk-p-4-0 dk-border-t${here}">${count(b, 'row')} per transaction: ${count(w.transactions, 'transaction')}, ${sec(w.ms)}, a search waits up to ${msText(w.readWaitMs)}, ${count(w.redo, 'row')} redone</li>`;
  }).join('');
  return `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-break">${rows}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: a flat ${TX_MS} ms per transaction and ${ROW_MS} ms per row, with the sync cursor saved in each transaction.</p>`;
}

function setup(vp, fixed, prm) {
  const batch = fixed ? FIXED_BATCH : BROKEN_BATCH;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Keziah opens the tracker on a new laptop. The sync engine has ${n(ROWS)} issues to write to IndexedDB, and search opens once they are all written. ${fixed
      ? `The sync client writes ${n(batch)} issues and the sync cursor in each transaction.`
      : 'The sync client writes each issue and the sync cursor in a transaction of its own.'}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Run the first sync', 'data-run', true)}${btn('Compare batch sizes', 'data-compare')}</div>
    <div class="dk-mt-10 dk-fs-13" data-play hidden>
      <div class="dk-flex dk-wrap dk-between dk-gap-4 dk-tabular"><span data-rows></span><span data-clock></span></div>
      <div class="dk-mt-4 dk-h-12 dk-r-4 dk-bg-surface-2 dk-border dk-overflow-hidden" aria-hidden="true"><div class="dk-h-12 ${fixed ? 'dk-bg-ok' : 'dk-bg-critical'}" data-bar></div></div>
      <p class="dk-m-t4 dk-fs-12 dk-muted">Played at ${SPEED} times the model's speed.</p>
    </div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const q = (s) => vp.querySelector(s);
  const [play, rowsEl, clock, bar, out, detail] = ['[data-play]', '[data-rows]', '[data-clock]', '[data-bar]', '[data-out]', '[data-detail]'].map(q);
  const total = writeRows(ROWS, batch).ms;
  let raf = 0;
  const draw = (t) => {
    const done = rowsWrittenBy(t, ROWS, batch);
    rowsEl.textContent = `Rows written: ${n(done)} of ${n(ROWS)}`;
    clock.textContent = `Model time: ${sec(t)}`;
    bar.style.width = `${(100 * done) / ROWS}%`;
  };
  const finish = () => {
    draw(total);
    out.innerHTML = summary(batch, fixed);
    detail.innerHTML = details(batch);
  };
  q('[data-run]').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    play.hidden = false;
    detail.innerHTML = '';
    if (prm) return finish();
    out.textContent = 'Syncing. Search is waiting.';
    const start = performance.now();
    const tick = (now) => {
      if (!bar.isConnected) return;
      const t = Math.min(total, (now - start) * SPEED);
      draw(t);
      if (t < total) raf = requestAnimationFrame(tick);
      else finish();
    };
    raf = requestAnimationFrame(tick);
  });
  q('[data-compare]').addEventListener('click', () => {
    cancelAnimationFrame(raf);
    const one = writeRows(ROWS, ROWS);
    out.innerHTML = `Compared ${BATCHES.length} batch sizes. One transaction for all ${n(ROWS)} rows is the fastest at ${sec(one.ms)}, and a search waits up to ${msText(one.readWaitMs)} behind it.`;
    detail.innerHTML = compare(batch);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp, prm) => setup(vp, false, prm),
    renderFixed: (vp, prm) => setup(vp, true, prm),
  });
}
