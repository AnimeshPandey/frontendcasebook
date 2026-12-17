import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const INPUT = 'width:5em;min-height:36px;padding:4px 6px;border:1px solid var(--casebook-border);border-radius:6px;font:inherit;background:var(--casebook-bg);color:var(--casebook-ink);';
const START = { name: 'Desk lamp', price: 40, stock: 12, version: 3 };

function setup(vp, mode) {
  let record = { ...START };
  const copies = { ana: { ...record }, ben: { ...record } };
  const pane = (who, label, field) => `
    <div style="flex:1 1 140px;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;">
      <p style="margin:0 0 6px;font-size:13px;font-weight:600;color:var(--casebook-ink);">${label}</p>
      <label style="font-size:13px;color:var(--casebook-ink);">${field === 'price' ? 'Price £' : 'Stock'} <input type="number" data-${who} value="${field === 'price' ? 35 : 8}" style="${INPUT}"></label>
      <p data-${who}-v style="margin:4px 0;font-size:12px;color:var(--casebook-ink-muted);">Opened version ${record.version}</p>
      <button type="button" data-save="${who}" style="${BTN}font-weight:600;">Save</button>
    </div>`;
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">${pane('ana', 'Ana edits the price', 'price')}${pane('ben', 'Ben edits the stock', 'stock')}</div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">Both opened the lamp at £40, stock 12. Ana typed £35 and Ben typed 8. Save Ana first.</p>
    <p data-server style="margin:6px 0 0;font-size:13px;color:var(--casebook-ink);"></p>
    <div role="log" aria-label="Server log"><ol data-log style="margin:6px 0 0;padding-inline-start:20px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></ol></div>`;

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
      log(`${name} sends the whole lamp, version ${mine.version}: <strong>200 OK</strong>${lost.length ? `. <strong style="color:${BAD};">Overwrote ${lost.join(' and ')} back to ${lost.map((k) => res.current[k]).join(', ')} without anyone noticing.</strong>` : '.'}`);
    } else {
      log(`${name} sends version ${mine.version}, but the server is on ${res.current.version}: <strong style="color:${OK};">409 Conflict</strong>. ${name} sees the new values and only re-applies the ${field}.`);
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
