import { wireToggleDemo } from './_demo-utils.js';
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

function setup(vp, mode) {
  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-end">
      <label class="dk-fs-12-5 dk-muted">Filter by customer
        <input class="dk-block dk-mt-4 dk-w-180 dk-p-8 dk-font-inherit dk-fs-16 dk-border dk-r-8 dk-bg dk-ink" data-filter type="search" autocomplete="off">
      </label>
      <button class="dk-btn" type="button" data-rerender>Render again</button>
    </div>
    <div class="dk-mt-10 dk-h-288 dk-overflow-auto dk-border dk-r-10 dk-bg" data-scroll tabindex="0" aria-label="Orders">
      <table class="dk-collapse dk-fs-12-5 dk-ink dk-min-w-640" data-table>
        <thead><tr>${HEAD.map((h) => `<th class="dk-position-sticky dk-top-0 dk-bg dk-text-start dk-p-8" scope="col">${h}</th>`).join('')}</tr></thead>
        <tbody data-body></tbody>
      </table>
    </div>
    <div class="dk-mt-8 dk-fs-13 dk-ink" data-out role="status"></div>`;

  const $ = (s) => vp.querySelector(s);
  const body = $('[data-body]');
  const scroller = $('[data-scroll]');
  const table = $('[data-table]');
  let rows = ORDERS;
  let raf = 0;

  const rowHtml = (r, i) => `<tr class="dk-h-36"${mode === 'fixed' ? ` aria-rowindex="${i + 2}"` : ''}>${r.map((c) => `<td class="dk-p-0-8 dk-nowrap dk-border-t">${c}</td>`).join('')}</tr>`;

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
    $('[data-out]').innerHTML = `${label}: <strong class="${dt > 50 ? 'dk-bad' : 'dk-ok'}">${dt.toFixed(1)} ms</strong> on this device. Elements in the table: <strong class="${els > 1400 ? 'dk-bad' : 'dk-ok'}">${els.toLocaleString()}</strong>. Matching orders: ${rows.length.toLocaleString()}.`;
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
