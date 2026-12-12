import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:36px;padding:4px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const SEL = 'min-height:36px;max-width:100%;font:inherit;font-size:12px;padding:2px 4px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);';
const FIELDS = [
  ['status', 'Status', ['Paid', 'Refunded', 'Pending', 'Failed']],
  ['month', 'Month', ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']],
  ['amount', 'Amount', ['Under £50', '£50 to £100', 'Over £100']],
  ['country', 'Country', ['UK', 'US', 'DE', 'FR', 'IN']],
  ['channel', 'Channel', ['Web', 'App', 'Store']],
  ['payment', 'Payment', ['Card', 'PayPal', 'Bank']],
  ['device', 'Device', ['Desktop', 'Phone', 'Tablet']],
  ['plan', 'Plan', ['Free', 'Plus', 'Team']],
  ['coupon', 'Coupon', ['None', 'SPRING', 'WELCOME10']],
  ['currency', 'Currency', ['GBP', 'USD', 'EUR']],
  ['region', 'Region', ['North', 'South', 'East', 'West']],
  ['rep', 'Account rep', ['Asha', 'Bo', 'Cruz', 'Dee']],
];
const PRIMARY = 4;
let seed = 7;
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const ORDERS = Array.from({ length: 600 }, () => Object.fromEntries(FIELDS.map(([k, , opts]) => {
  const w = k === 'status' ? [0.7, 0.08, 0.14, 0.08] : null;
  if (!w) return [k, opts[Math.floor(rand() * opts.length)]];
  let r = rand();
  return [k, opts[w.findIndex((p) => (r -= p) < 0)] ?? opts[0]];
})));
const PRESETS = [['Refunds over £100', { status: 'Refunded', amount: 'Over £100' }], ['Failed payments', { status: 'Failed' }]];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let picked = {};
  vp.innerHTML = `
    ${fixed ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">${PRESETS.map(([l], i) => `<button type="button" data-preset="${i}" style="${BTN}">${l}</button>`).join('')}</div>` : ''}
    <div data-filters></div>
    <div data-chips style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const matches = (o, except) => Object.entries(picked).every(([k, v]) => k === except || o[k] === v);
  const count = (k, v) => ORDERS.filter((o) => o[k] === v && matches(o, k)).length;

  const select = ([k, label, opts]) => `<label style="display:flex;flex-direction:column;font-size:12px;gap:2px;">${label}
      <select data-k="${k}" style="${SEL}"><option value="">Any</option>${opts.map((v) => {
        const n = fixed ? count(k, v) : null;
        return `<option value="${v}" ${picked[k] === v ? 'selected' : ''} ${fixed && n === 0 && picked[k] !== v ? 'disabled' : ''}>${v}${fixed ? ` (${n})` : ''}</option>`;
      }).join('')}</select></label>`;
  const grid = (list) => `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px;">${list.map(select).join('')}</div>`;

  const draw = () => {
    const open = $('details')?.open;
    $('[data-filters]').innerHTML = fixed
      ? `${grid(FIELDS.slice(0, PRIMARY))}<details ${open ? 'open' : ''} style="margin-top:6px;font-size:13px;"><summary style="cursor:pointer;min-height:32px;">More filters (${FIELDS.length - PRIMARY})</summary>${grid(FIELDS.slice(PRIMARY))}</details>`
      : grid(FIELDS);
    vp.querySelectorAll('[data-k]').forEach((s) => s.addEventListener('change', () => { if (s.value) picked[s.dataset.k] = s.value; else delete picked[s.dataset.k]; draw(); vp.querySelector(`[data-k="${s.dataset.k}"]`).focus(); }));
    $('[data-chips]').innerHTML = fixed ? Object.entries(picked).map(([k, v]) => `<button type="button" data-chip="${k}" aria-label="Remove ${v}" style="${BTN}min-height:32px;">${v} ✕</button>`).join('') : '';
    vp.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => { delete picked[b.dataset.chip]; draw(); }));
    const n = ORDERS.filter((o) => matches(o)).length;
    const visible = fixed ? PRIMARY : FIELDS.length;
    const options = FIELDS.slice(0, visible).reduce((a, [, , o]) => a + o.length, 0);
    $('[data-out]').innerHTML = `<strong style="color:${n ? OK : BAD};">${n} ${n === 1 ? 'order' : 'orders'}</strong>${n ? '' : ', and nothing says which filter emptied the list'}. On screen: <strong style="color:${visible > 6 ? BAD : OK};">${visible} filters with ${options} options</strong>${fixed ? `, ${FIELDS.length - PRIMARY} more under More filters, and options that would give zero results are disabled` : ''}.`;
  };
  vp.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { picked = { ...PRESETS[+b.dataset.preset][1] }; draw(); }));
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
