import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const N = 3000;
const ROW = 36;
const VIEW = 288;
const BUFFER = 5;
const FIRST = ['Ana', 'Ben', 'Chen', 'Dana', 'Eli', 'Fatima', 'Goran', 'Hana', 'Ivan', 'Jun', 'Kofi', 'Lena', 'Mateo', 'Nia', 'Omar', 'Priya'];
const LAST = ['Okafor', 'Silva', 'Novak', 'Tanaka', 'Haddad', 'Kowalski', 'Mensah', 'Rossi', 'Larsen', 'Iyer'];
const ORDERS = Array.from({ length: N }, (_, i) => [
  `#${10000 + i}`, `${FIRST[i % 16]} ${LAST[(i * 7) % 10]}`, `Nov ${1 + (i % 30)}`, `$${(20 + ((i * 37) % 900)).toFixed(2)}`,
  ['Paid', 'Shipped', 'Refunded'][i % 3], `${1 + (i % 5)} items`, ['Card', 'PayPal', 'Bank'][i % 3], ['EU', 'US', 'APAC'][i % 3],
]);
const HEAD = ['Order', 'Customer', 'Date', 'Total', 'Status', 'Items', 'Payment', 'Region'];
const CELL = 'padding:0 8px;white-space:nowrap;border-top:1px solid var(--casebook-border);';

function setup(vp, mode) {
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:end;">
      <label style="font-size:12.5px;color:var(--casebook-ink-muted);">Filter by customer
        <input data-filter type="search" autocomplete="off" style="display:block;margin-top:4px;width:180px;padding:8px;font:inherit;font-size:16px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);color:var(--casebook-ink);">
      </label>
      <button type="button" data-rerender style="${BTN}">Render again</button>
    </div>
    <div data-scroll tabindex="0" aria-label="Orders" style="margin-top:10px;height:${VIEW}px;overflow:auto;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <table data-table style="border-collapse:collapse;font-size:12.5px;color:var(--casebook-ink);min-width:640px;">
        <thead><tr>${HEAD.map((h) => `<th scope="col" style="position:sticky;top:0;background:var(--casebook-bg);text-align:start;padding:8px;">${h}</th>`).join('')}</tr></thead>
        <tbody data-body></tbody>
      </table>
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const body = $('[data-body]');
  const scroller = $('[data-scroll]');
  const table = $('[data-table]');
  let rows = ORDERS;
  let raf = 0;

  const rowHtml = (r, i) => `<tr${mode === 'fixed' ? ` aria-rowindex="${i + 2}"` : ''} style="height:${ROW}px;">${r.map((c) => `<td style="${CELL}">${c}</td>`).join('')}</tr>`;

  const renderWindow = () => {
    if (mode === 'broken') { body.innerHTML = rows.map(rowHtml).join(''); return; }
    const first = Math.max(0, Math.floor(scroller.scrollTop / ROW) - BUFFER);
    const last = Math.min(rows.length, Math.ceil((scroller.scrollTop + VIEW) / ROW) + BUFFER);
    const pad = (n) => (n ? `<tr aria-hidden="true" style="height:${n * ROW}px;"><td colspan="8"></td></tr>` : '');
    body.innerHTML = pad(first) + rows.slice(first, last).map((r, k) => rowHtml(r, first + k)).join('') + pad(rows.length - last);
    table.setAttribute('aria-rowcount', String(rows.length + 1));
  };

  const timed = (label) => {
    const t0 = performance.now();
    renderWindow();
    void table.offsetHeight;
    const dt = performance.now() - t0;
    const els = table.getElementsByTagName('*').length;
    $('[data-out]').innerHTML = `${label}: <strong style="color:${dt > 50 ? BAD : OK};">${dt.toFixed(1)} ms</strong> on this device. Elements in the table: <strong style="color:${els > 1400 ? BAD : OK};">${els.toLocaleString()}</strong>. Matching orders: ${rows.length.toLocaleString()}.`;
  };

  $('[data-filter]').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    rows = q ? ORDERS.filter((r) => r[1].toLowerCase().includes(q)) : ORDERS;
    scroller.scrollTop = 0;
    timed('Last keystroke');
  });
  $('[data-rerender]').addEventListener('click', () => timed('Full render'));
  scroller.addEventListener('scroll', () => {
    if (mode === 'broken') return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(renderWindow);
  }, { passive: true });
  timed('First render');
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
