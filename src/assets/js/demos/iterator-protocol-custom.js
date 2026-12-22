const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-12">
      <button class="dk-btn" type="button" data-run>Render the table, then export</button>
      <button class="dk-btn" type="button" data-break>Loop twice with break</button>
    </div>
    <div class="dk-mt-10 dk-fs-12-5 dk-ink" data-out></div>`;
  const out = host.querySelector('[data-out]');
  const td = (v, good) => `<td style="padding:4px 8px;font-weight:600;color:${good ? OK : BAD};">${v}</td>`;
  const table = (head, rows) => `<table class="dk-collapse dk-w-full"><thead><tr>${head.map((h) => `<th class="dk-text-start dk-p-4-8" scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    const rows = [['BrokenResults', BrokenResults], ['FixedResults', makeFixed(() => {})]].map(([name, C]) => {
      const results = new C(ROWS);
      let table = 0;
      for (const r of results) table += r ? 1 : 0;
      let csv = 0;
      for (const r of results) csv += r ? 1 : 0;
      return `<tr class="dk-border-t"><td class="dk-p-4-8"><code>${name}</code></td>${td(table, table === 120)}${td(csv, csv === 120)}</tr>`;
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
      return `<tr class="dk-border-t"><td class="dk-p-4-8"><code>${name}</code></td>${td(first ?? 'none', first === 1)}${td(n, n === 120)}</tr>`;
    });
    if (!('return' in BrokenResults.prototype)) log.unshift('BrokenResults: no return() method, so the break left the index at 3.');
    out.innerHTML = table(['Class', 'Second loop starts at row', 'Rows in second loop'], rows)
      + `<ul style="margin:8px 0 0;padding-left:18px;line-height:1.6;">${log.map((l) => `<li>${l}</li>`).join('')}</ul>`;
  });
}
