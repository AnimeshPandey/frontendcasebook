const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ROWS = Array.from({ length: 120 }, (_, i) => ({ id: i + 1, total: 40 + i }));

class BrokenResults {
  constructor(rows) { this.rows = rows; this.i = 0; }
  [Symbol.iterator]() { return this; }
  next() {
    return this.i < this.rows.length
      ? { value: this.rows[this.i++], done: false }
      : { value: undefined, done: true };
  }
}

function makeFixed(onEarlyExit) {
  return class FixedResults {
    constructor(rows) { this.rows = rows; }
    *[Symbol.iterator]() {
      let finished = false;
      try { yield* this.rows; finished = true; } finally { if (!finished) onEarlyExit(); }
    }
  };
}

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Render the table, then export</button>
      <button type="button" data-break style="${BTN}">Loop twice with break</button>
    </div>
    <div data-out style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);"></div>`;
  const out = host.querySelector('[data-out]');
  const td = (v, good) => `<td style="padding:4px 8px;font-weight:600;color:${good ? OK : BAD};">${v}</td>`;
  const table = (head, rows) => `<table style="border-collapse:collapse;width:100%;"><thead><tr>${head.map((h) => `<th scope="col" style="text-align:start;padding:4px 8px;">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const rows = [['BrokenResults', BrokenResults], ['FixedResults', makeFixed(() => {})]].map(([name, C]) => {
      const results = new C(ROWS);
      let table = 0;
      for (const r of results) table += r ? 1 : 0;
      let csv = 0;
      for (const r of results) csv += r ? 1 : 0;
      return `<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:4px 8px;"><code>${name}</code></td>${td(table, table === 120)}${td(csv, csv === 120)}</tr>`;
    });
    out.innerHTML = table(['Class', 'Rows in the table', 'Rows in the CSV'], rows);
  });

  host.querySelector('[data-break]').addEventListener('click', () => {
    const log = [];
    const rows = [['BrokenResults', BrokenResults], ['FixedResults', makeFixed(() => log.push('FixedResults: return() ran after break, so the generator\'s finally block cleaned up.'))]].map(([name, C]) => {
      const results = new C(ROWS);
      for (const r of results) if (r.id === 3) break;
      let first = null;
      let n = 0;
      for (const r of results) { first ??= r.id; n++; }
      return `<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:4px 8px;"><code>${name}</code></td>${td(first ?? 'none', first === 1)}${td(n, n === 120)}</tr>`;
    });
    if (!('return' in BrokenResults.prototype)) log.unshift('BrokenResults: no return() method, so the break left the index at 3.');
    out.innerHTML = table(['Class', 'Second loop starts at row', 'Rows in second loop'], rows)
      + `<ul style="margin:8px 0 0;padding-left:18px;line-height:1.6;">${log.map((l) => `<li>${l}</li>`).join('')}</ul>`;
  });
}
