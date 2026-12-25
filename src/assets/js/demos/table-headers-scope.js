import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const COLS = ['Feature', 'Starter', 'Team', 'Enterprise'];
const ROWS = [
  ['Projects', '3', 'Unlimited', 'Unlimited'],
  ['Single sign-on', 'No', 'No', 'Yes'],
  ['Audit log', 'No', 'Yes', 'Yes'],
  ['Support', 'Email', 'Email and chat', '24/7 phone'],
];

const markup = (fixed) => fixed
  ? `<table data-table><caption>Plan comparison</caption>
      <thead><tr>${COLS.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>
      <tbody>${ROWS.map(([h, ...v]) => `<tr><th scope="row">${h}</th>${v.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`
  : `<p class="cap">Plan comparison</p><table data-table>
      <tr class="head">${COLS.map((c) => `<td>${c}</td>`).join('')}</tr>
      ${ROWS.map(([h, ...v]) => `<tr><td class="rowh">${h}</td>${v.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}
    </table>`;

const headersFor = (cell) => {
  const row = cell.parentElement;
  const col = cell.cellIndex;
  const table = cell.closest('table');
  const rowH = [...row.cells].find((c) => c !== cell && c.tagName === 'TH' && c.getAttribute('scope') === 'row');
  const colH = [...table.rows].map((r) => r.cells[col]).find((c) => c && c !== cell && c.tagName === 'TH' && c.getAttribute('scope') === 'col');
  return { rowH: rowH?.textContent, colH: colH?.textContent };
};

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <style>
      .cbk-ths { max-width:100%; overflow-x:auto; }
      .cbk-ths :where(table, caption, th, td, p) { margin:0; font:inherit; letter-spacing:normal; text-transform:none; }
      .cbk-ths table.t { border-collapse:collapse; min-width:420px; width:100%; font:13px/1.35 system-ui,sans-serif; color:var(--casebook-ink); background:var(--casebook-surface); }
      .cbk-ths .t caption, .cbk-ths .cap { text-align:left; font-weight:700; padding:0 0 6px; color:var(--casebook-ink); font:700 13.5px/1.3 system-ui,sans-serif; }
      .cbk-ths .t th, .cbk-ths .t td { border:1px solid var(--casebook-border); padding:7px 9px; text-align:left; vertical-align:top; }
      .cbk-ths .t thead th, .cbk-ths .t .head td { background:var(--casebook-surface-2); font-weight:700; }
      .cbk-ths .t tbody th, .cbk-ths .t .rowh { font-weight:700; background:var(--casebook-surface-2); }
      .cbk-ths .t .is-cur { outline:3px solid var(--casebook-accent); outline-offset:-3px; }
      .cbk-ths [data-grid]:focus-visible { outline:3px solid var(--casebook-accent); outline-offset:3px; border-radius:4px; }
    </style>
    <div class="cbk-ths">
      <div data-grid tabindex="0" role="group" aria-label="Plan comparison table. Use the arrow keys to move the reading cursor.">${markup(fixed)}</div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted">Click a cell, or focus the table and use the arrow keys.</p>
    <div class="dk-mt-8 dk-p-10-12 dk-border dk-r-8">
      <div class="dk-fs-12 dk-muted">What a screen reader can tell you about this cell</div>
      <div class="dk-mt-2 dk-fs-15 dk-fw-600 dk-ink" data-say aria-live="polite"></div>
    </div>
    <p class="dk-m-t8 dk-fs-13" data-score></p>`;

  const table = vp.querySelector('[data-table]');
  table.classList.add('t');
  const grid = vp.querySelector('[data-grid]');
  const say = vp.querySelector('[data-say]');
  let r = 2;
  let c = 2;

  const show = () => {
    table.querySelectorAll('.is-cur').forEach((x) => x.classList.remove('is-cur'));
    const cell = table.rows[r].cells[c];
    cell.classList.add('is-cur');
    const text = cell.textContent;
    if (cell.tagName === 'TH') {
      say.textContent = `${cell.getAttribute('scope') === 'col' ? 'Column header' : 'Row header'}: ${text}`;
    } else {
      const { rowH, colH } = headersFor(cell);
      say.textContent = [rowH, colH, text].filter(Boolean).join(', ');
    }
    say.style.color = cell.tagName === 'TD' && !headersFor(cell).rowH ? BAD : 'var(--casebook-ink)'; if (cell.tagName === 'TD' && !headersFor(cell).rowH) say.dataset.mark = 'bad'; else delete say.dataset.mark;
  };

  const dataCells = [...table.querySelectorAll('td')].filter((td) => fixed || (td.parentElement.rowIndex > 0 && td.cellIndex > 0));
  const linked = dataCells.filter((td) => { const h = headersFor(td); return h.rowH && h.colH; }).length;
  const score = vp.querySelector('[data-score]');
  score.textContent = `Data cells linked to both of their headers: ${linked} of ${dataCells.length}. Table name: ${table.querySelector('caption') ? '"Plan comparison"' : 'none'}.`;
  score.style.color = linked === dataCells.length && table.caption ? OK : BAD; score.dataset.mark = linked === dataCells.length && table.caption ? 'ok' : 'bad';

  table.addEventListener('click', (e) => {
    const cell = e.target.closest('td, th');
    if (!cell) return;
    r = cell.parentElement.rowIndex;
    c = cell.cellIndex;
    show();
  }, { signal: ac.signal });
  grid.addEventListener('keydown', (e) => {
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    r = Math.max(0, Math.min(table.rows.length - 1, r + d[0]));
    c = Math.max(0, Math.min(COLS.length - 1, c + d[1]));
    show();
  }, { signal: ac.signal });
  show();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
