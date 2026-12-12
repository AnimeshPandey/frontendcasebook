import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
const TD = 'padding:0 8px;height:32px;border-bottom:1px solid var(--casebook-border);white-space:nowrap;';

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
      ${fixed ? '<label style="font-size:13px;">Find a customer <input data-q value="Okafor" style="font:inherit;font-size:13px;width:110px;min-height:36px;padding:4px 8px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);"></label>' : ''}
      <button type="button" data-find style="${BTN}font-weight:600;">${fixed ? 'Search the table' : 'Find "Okafor" (Ctrl+F)'}</button>
      <button type="button" data-sr style="${BTN}">What a screen reader hears</button>
    </div>
    <div data-scroll tabindex="0" aria-label="Customers, scrollable" style="margin-top:8px;height:${H}px;overflow:auto;border:1px solid var(--casebook-border);border-radius:8px;">
      <table ${fixed ? `aria-rowcount="${N + 1}"` : ''} style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr ${fixed ? 'aria-rowindex="1"' : ''}><th scope="col" style="${TD}text-align:left;position:sticky;top:0;background:var(--casebook-surface-2,var(--casebook-bg));">ID</th><th scope="col" style="${TD}text-align:left;position:sticky;top:0;background:var(--casebook-surface-2,var(--casebook-bg));">Customer</th><th scope="col" style="${TD}text-align:right;position:sticky;top:0;background:var(--casebook-surface-2,var(--casebook-bg));">Total</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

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
      rows.push(`<tr data-i="${i}" ${fixed ? `aria-rowindex="${i + 2}" tabindex="-1"` : ''} style="${i === hit ? 'background:rgba(47,138,74,.16);' : ''}"><td style="${TD}">${r.id}</td><td style="${TD}">${r.name}</td><td style="${TD}text-align:right;">${r.total}</td></tr>`);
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
      out.innerHTML = `Find in page: <strong style="color:${matches ? OK : BAD};">${matches} ${matches === 1 ? 'match' : 'matches'}</strong>. Grace Okafor is row ${fmt(TARGET + 2)}, and the page only holds rows ${fmt(+rs[0].dataset.i + 2)} to ${fmt(+rs[rs.length - 1].dataset.i + 2)} right now.`;
      return;
    }
    const q = $('[data-q]').value.trim().toLowerCase();
    hit = q ? DATA.findIndex((r) => r.name.toLowerCase().includes(q) || String(r.id) === q) : -1;
    if (hit < 0) { out.innerHTML = `<strong style="color:${BAD};">No customer matches "${q.replace(/[<>&"]/g, '')}".</strong>`; render(); return; }
    scroller.scrollTop = hit * ROW - H / 2 + ROW;
    render();
    tbody.querySelector(`[data-i="${hit}"]`)?.focus({ preventScroll: true });
    out.innerHTML = `Table search: <strong style="color:${OK};">found row ${fmt(hit + 2)} of ${fmt(N + 1)}</strong>, ${DATA[hit].name}. The table scrolled to it and moved focus to the row.`;
  });

  $('[data-sr]').addEventListener('click', () => {
    const table = $('table');
    const count = table.getAttribute('aria-rowcount') || String(rendered().length + 1);
    const top = Math.floor(scroller.scrollTop / ROW);
    const cur = rendered().find((r) => +r.dataset.i === (hit >= 0 ? hit : top));
    const pos = cur?.getAttribute('aria-rowindex');
    out.innerHTML = `"Table, ${fmt(+count)} rows${pos ? `. Row ${fmt(+pos)} of ${fmt(+count)}` : ''}." <strong style="color:${fixed ? OK : BAD};">${fixed ? 'The total comes from aria-rowcount, and each row reports its real position.' : `The table has ${fmt(N)} customers, and a screen reader is told it has ${count} rows.`}</strong>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
