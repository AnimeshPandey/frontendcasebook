import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = 10000;
const BLOCK = 50;
const US_PER_FORMULA = 5;

// Cells are numbered so that every formula comes after the cells it reads.
export function makeSheet() {
  const cells = [];
  const add = (value, reads, fn) => { cells.push({ value, reads, fn, readBy: [] }); return cells.length - 1; };
  const rate = add(1.1);
  const tax = add(0.2);
  const price = [];
  const qty = [];
  for (let r = 0; r < ROWS; r++) { price.push(add(10 + (r % 90))); qty.push(add(1 + (r % 7))); }
  const sub = [];
  const gross = [];
  for (let r = 0; r < ROWS; r++) {
    const local = add(0, [price[r], rate], (v) => v[0] * v[1]);
    const net = add(0, [local, qty[r]], (v) => v[0] * v[1]);
    const withTax = add(0, [net, tax], (v) => v[0] * (1 + v[1]));
    gross.push(withTax);
    if (gross.length === BLOCK) sub.push(add(0, gross.splice(0), (v) => v.reduce((a, b) => a + b, 0)));
  }
  const total = add(0, sub, (v) => v.reduce((a, b) => a + b, 0));
  const home = add(0, [total, rate], (v) => v[0] / v[1]);
  cells.forEach((c, i) => (c.reads || []).forEach((p) => cells[p].readBy.push(i)));
  const sheet = { cells, rate, price, total, home, formulas: cells.filter((c) => c.fn).length };
  recalcAll(sheet);
  return sheet;
}

const evaluate = (cells, i) => { const c = cells[i]; c.value = c.fn(c.reads.map((p) => cells[p].value)); };

export function recalcAll({ cells }) {
  let n = 0;
  cells.forEach((c, i) => { if (c.fn) { evaluate(cells, i); n++; } });
  return n;
}

export function dirtyFrom({ cells }, start) {
  const found = [];
  const seen = new Set([start]);
  for (const queue = [start]; queue.length;) {
    for (const d of cells[queue.shift()].readBy) if (!seen.has(d)) { seen.add(d); found.push(d); queue.push(d); }
  }
  return found;
}

export function recalcDirty(sheet, start) {
  const order = dirtyFrom(sheet, start).sort((a, b) => a - b);
  order.forEach((i) => evaluate(sheet.cells, i));
  return order.length;
}

const money = (v) => v.toLocaleString('en', { maximumFractionDigits: 0 });

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const sheet = makeSheet();
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A quote sheet with ${ROWS.toLocaleString('en')} rows. Each row has a price and a quantity, and formulas turn them into local currency, tax, a subtotal every ${BLOCK} rows, one grand total and that total in the home currency: ${sheet.formulas.toLocaleString('en')} formulas. ${fixed ? 'An edit recalculates only the cells that depend on it, inputs before the formulas that read them.' : 'Any edit recalculates every formula.'}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Change one price</button>
      <button type="button" data-rate style="${BTN}">Change the exchange rate</button>
    </div>
    <p style="margin:8px 0 0;font-size:13px;">Grand total: <strong data-total>${money(sheet.cells[sheet.total].value)}</strong> · home currency: <strong data-home>${money(sheet.cells[sheet.home].value)}</strong></p>
    <div data-out role="status" style="margin-top:4px;font-size:13px;line-height:1.6;"></div>`;
  const edit = (cell, value, what) => {
    sheet.cells[cell].value = value;
    const n = fixed ? recalcDirty(sheet, cell) : recalcAll(sheet);
    const ms = (n * US_PER_FORMULA) / 1000;
    const slow = ms > 16;
    vp.querySelector('[data-total]').textContent = money(sheet.cells[sheet.total].value);
    vp.querySelector('[data-home]').textContent = money(sheet.cells[sheet.home].value);
    vp.querySelector('[data-out]').innerHTML = `<strong style="color:${slow ? BAD : OK};">${what}: ${n.toLocaleString('en')} formulas recalculated.</strong> If each takes ${US_PER_FORMULA} µs, that is ${ms < 0.1 ? 'under 0.1' : ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms${slow ? `, about ${Math.round(ms / 16.7)} frames with typing frozen` : ', well inside one frame'}.${fixed && slow ? ' Every formula here depends on the rate, so an edit like this belongs in a Web Worker.' : ''}`;
  };
  let bump = 0;
  vp.querySelector('[data-run]').addEventListener('click', () => { bump++; edit(sheet.price[41], 50 + bump * 10, 'One price changed'); });
  vp.querySelector('[data-rate]').addEventListener('click', () => { bump++; edit(sheet.rate, 1.1 + bump * 0.01, 'Exchange rate changed'); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
