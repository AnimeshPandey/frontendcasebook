import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const START = { name: 'Desk lamp', price: 40, stock: 12, version: 3 };

function setup(vp, mode) {
  let record = { ...START };
  const copies = { ana: { ...record }, ben: { ...record } };
  const pane = (who, label, field) => `
    <div class="dk-flex-1-1-140 dk-p-8-10 dk-border dk-r-8">
      <p class="dk-m-b6 dk-fs-13 dk-fw-600 dk-ink">${label}</p>
      <label class="dk-fs-13 dk-ink">${field === 'price' ? 'Price £' : 'Stock'} <input class="dk-w-5em dk-min-h-36 dk-p-4-6 dk-border dk-r-6 dk-font-inherit dk-bg dk-ink" type="number" data-${who} value="${field === 'price' ? 35 : 8}"></label>
      <p class="dk-m-y4 dk-fs-12 dk-muted" data-${who}-v>Opened version ${record.version}</p>
      <button class="dk-btn" type="button" data-save="${who}">Save</button>
    </div>`;
  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8">${pane('ana', 'Ana edits the price', 'price')}${pane('ben', 'Ben edits the stock', 'stock')}</div>
    <p class="dk-m-t8 dk-fs-12 dk-muted">Both opened the lamp at £40, stock 12. Ana typed £35 and Ben typed 8. Save Ana first.</p>
    <p class="dk-m-t6 dk-fs-13 dk-ink" data-server></p>
    <div role="log" aria-label="Server log"><ol class="dk-m-t6 dk-p-is-20 dk-fs-13 dk-lh-16 dk-ink" data-log></ol></div>`;

  const $ = (s) => vp.querySelector(s);
  const showServer = () => { $('[data-server]').innerHTML = `Server: <strong>${record.name}</strong>, £${record.price}, stock ${record.stock}, version ${record.version}`; };
  const log = (html) => { const li = document.createElement('li'); li.innerHTML = html; $('[data-log]').append(li); };
  showServer();

  const put = (body) => {
    if (mode === 'fixed' && body.version !== record.version) return { status: 409, current: { ...record } };
    record = { ...body, version: record.version + 1 };
    return { status: 200, current: { ...record } };
  };

  vp.querySelectorAll('[data-save]').forEach((btn) => btn.addEventListener('click', () => {
    const who = btn.dataset.save;
    const field = who === 'ana' ? 'price' : 'stock';
    const name = who === 'ana' ? 'Ana' : 'Ben';
    const mine = { ...copies[who], [field]: Number($(`[data-${who}]`).value) };
    const lostBefore = { price: record.price, stock: record.stock };
    const res = put(mine);
    if (res.status === 200) {
      copies[who] = { ...res.current };
      const lost = ['price', 'stock'].filter((k) => k !== field && lostBefore[k] !== res.current[k]);
      log(`${name} sends the whole lamp, version ${mine.version}: <strong>200 OK</strong>${lost.length ? `. <strong class="dk-bad">Overwrote ${lost.join(' and ')} back to ${lost.map((k) => res.current[k]).join(', ')} without anyone noticing.</strong>` : '.'}`);
    } else {
      log(`${name} sends version ${mine.version}, but the server is on ${res.current.version}: <strong class="dk-ok">409 Conflict</strong>. ${name} sees the new values and only re-applies the ${field}.`);
      copies[who] = { ...res.current, [field]: mine[field] };
      const again = put(copies[who]);
      copies[who] = { ...again.current };
      log(`${name} retries on version ${res.current.version}: <strong>200 OK</strong>. Both changes kept.`);
    }
    $(`[data-${who}-v]`).textContent = `Opened version ${copies[who].version}`;
    showServer();
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
