const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TD = 'padding:4px 6px;border-top:1px solid var(--casebook-border);vertical-align:top;';

const BASELINE = { 'src/cart.ts': 14, 'src/checkout.ts': 9, 'src/search.ts': 22, 'src/legacy/report.ts': 61 };
const PRS = [
  ['#412 Tidy cart totals', { 'src/cart.ts': 8 }],
  ['#413 Add gift cards', { 'src/gift-cards.ts': 3 }],
  ['#414 Search tweaks', { 'src/search.ts': 18, 'src/checkout.ts': 10 }],
  ['#415 Fix nulls in checkout', { 'src/checkout.ts': 2 }],
];

function ratchet(base, changes) {
  const now = { ...base, ...changes };
  const worse = Object.entries(now).filter(([f, n]) => n > (base[f] ?? 0));
  return { now, worse };
}

const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);

export function initDemo(root) {
  const host = root.querySelector('[data-runner]');
  host.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Check four pull requests</button>
    </div>
    <div data-out role="status" style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);overflow-x:auto;"></div>`;

  host.querySelector('[data-run]').addEventListener('click', () => {
    let base = { ...BASELINE };
    const rows = PRS.map(([title, changes]) => {
      const before = total(base);
      const { now, worse } = ratchet(base, changes);
      if (worse.length) {
        return `<tr><td style="${TD}">${title}</td><td style="${TD}color:${BAD};font-weight:600;">Fail</td><td style="${TD}">${worse.map(([f, n]) => `${f}: ${base[f] ?? 0} → ${n}`).join('<br>')}</td><td style="${TD}">${before}</td></tr>`;
      }
      base = now;
      return `<tr><td style="${TD}">${title}</td><td style="${TD}color:${OK};font-weight:600;">Pass</td><td style="${TD}">Baseline lowered</td><td style="${TD}">${total(base)}</td></tr>`;
    });
    host.querySelector('[data-out]').innerHTML = `<table style="border-collapse:collapse;width:100%;"><thead><tr><th scope="col" style="text-align:start;padding:4px 6px;">Pull request</th><th scope="col" style="text-align:start;padding:4px 6px;">Ratchet</th><th scope="col" style="text-align:start;padding:4px 6px;">Why</th><th scope="col" style="text-align:start;padding:4px 6px;">Strict errors</th></tr></thead><tbody>${rows.join('')}</tbody></table>
      <p style="margin:6px 0 0;">Started at ${total(BASELINE)} strict errors. #414 fixed four in search but added one in checkout, and the per-file check still failed it.</p>`;
  });
}
