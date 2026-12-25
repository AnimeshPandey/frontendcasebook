import { wireToggleDemo } from './_demo-utils.js';
const FIRST = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli', 'Fatima', 'Gus', 'Hana', 'Ivan', 'Jo'];
const LAST = ['Smith', 'Jones', 'Patel', 'Garcia', 'Kim', 'Novak', 'Silva', 'Brown', 'Haddad', 'Lee'];
const N = 2000;
const ROW = 32;
const H = 256;
const TARGET = 1411;
const DATA = Array.from({ length: N }, (_, i) => ({
  id: 10001 + i,
  name: i === TARGET ? 'Grace Okafor' : `${FIRST[i % 10]} ${LAST[(i * 7 + 3) % 10]}`,
  total: `£${((i * 37) % 900 + 20).toFixed(2)}`,
}));
const fmt = (n) => n.toLocaleString('en-GB');

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div class="dk-flex dk-gap-8 dk-wrap dk-items-center">
      ${fixed ? '<label class="dk-fs-13">Find a customer <input class="dk-font-inherit dk-fs-13 dk-w-110 dk-min-h-36 dk-p-4-8 dk-border dk-r-6 dk-bg dk-ink" data-q value="Okafor"></label>' : ''}
      <button class="dk-btn" type="button" data-find>${fixed ? 'Search the table' : 'Find "Okafor" (Ctrl+F)'}</button>
      <button class="dk-btn" type="button" data-sr>What a screen reader hears</button>
    </div>
    <div class="dk-mt-8 dk-h-256 dk-overflow-auto dk-border dk-r-8" data-scroll tabindex="0" aria-label="Customers, scrollable">
      <table class="dk-w-full dk-collapse dk-fs-13" ${fixed ? `aria-rowcount="${N + 1}"` : ''}>
        <thead><tr ${fixed ? 'aria-rowindex="1"' : ''}><th class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap dk-text-left dk-position-sticky dk-top-0 dk-bg-surface-2-bg" scope="col">ID</th><th class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap dk-text-left dk-position-sticky dk-top-0 dk-bg-surface-2-bg" scope="col">Customer</th><th class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap dk-text-right dk-position-sticky dk-top-0 dk-bg-surface-2-bg" scope="col">Total</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;

  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroll]');
  const tbody = $('tbody');
  const out = $('[data-out]');
  let hit = -1;

  const render = () => {
    const focused = tbody.contains(document.activeElement) ? document.activeElement.dataset.i : null;
    const start = Math.max(0, Math.floor(scroller.scrollTop / ROW) - 4);
    const end = Math.min(N, start + Math.ceil(H / ROW) + 8);
    const rows = [];
    for (let i = start; i < end; i++) {
      const r = DATA[i];
      rows.push(`<tr data-i="${i}" ${fixed ? `aria-rowindex="${i + 2}" tabindex="-1"` : ''} style="${i === hit ? 'background:rgba(47,138,74,.16);' : ''}"><td class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap">${r.id}</td><td class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap">${r.name}</td><td class="dk-p-0-8 dk-h-32 dk-border-b dk-nowrap dk-text-right">${r.total}</td></tr>`);
    }
    tbody.innerHTML = `<tr aria-hidden="true" style="height:${start * ROW}px"></tr>${rows.join('')}<tr aria-hidden="true" style="height:${(N - end) * ROW}px"></tr>`;
    if (focused) tbody.querySelector(`[data-i="${focused}"]`)?.focus({ preventScroll: true });
  };
  const rendered = () => [...tbody.rows].filter((r) => r.dataset.i);
  scroller.addEventListener('scroll', render, { passive: true });
  render();

  $('[data-find]').addEventListener('click', () => {
    if (!fixed) {
      const matches = rendered().filter((r) => r.textContent.includes('Okafor')).length;
      const rs = rendered();
      out.innerHTML = `Find in page: <strong class="${matches ? 'dk-ok' : 'dk-bad'}">${matches} ${matches === 1 ? 'match' : 'matches'}</strong>. Grace Okafor is row ${fmt(TARGET + 2)}, and the page only holds rows ${fmt(+rs[0].dataset.i + 2)} to ${fmt(+rs[rs.length - 1].dataset.i + 2)} right now.`;
      return;
    }
    const q = $('[data-q]').value.trim().toLowerCase();
    hit = q ? DATA.findIndex((r) => r.name.toLowerCase().includes(q) || String(r.id) === q) : -1;
    if (hit < 0) { out.innerHTML = `<strong class="dk-bad">No customer matches "${q.replace(/[<>&"]/g, '')}".</strong>`; render(); return; }
    scroller.scrollTop = hit * ROW - H / 2 + ROW;
    render();
    tbody.querySelector(`[data-i="${hit}"]`)?.focus({ preventScroll: true });
    out.innerHTML = `Table search: <strong class="dk-ok">found row ${fmt(hit + 2)} of ${fmt(N + 1)}</strong>, ${DATA[hit].name}. The table scrolled to it and moved focus to the row.`;
  });

  $('[data-sr]').addEventListener('click', () => {
    const table = $('table');
    const count = table.getAttribute('aria-rowcount') || String(rendered().length + 1);
    const top = Math.floor(scroller.scrollTop / ROW);
    const cur = rendered().find((r) => +r.dataset.i === (hit >= 0 ? hit : top));
    const pos = cur?.getAttribute('aria-rowindex');
    out.innerHTML = `"Table, ${fmt(+count)} rows${pos ? `. Row ${fmt(+pos)} of ${fmt(+count)}` : ''}." <strong class="${fixed ? 'dk-ok' : 'dk-bad'}">${fixed ? 'The total comes from aria-rowcount, and each row reports its real position.' : `The table has ${fmt(N)} customers, and a screen reader is told it has ${count} rows.`}</strong>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
