import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const base = () => ({ customer: { name: 'Ana' }, item: { name: 'Steel kettle', stock: 3 }, discountPct: 15, shipping: { city: 'Porto' } });
const SCENARIOS = {
  normal: { label: 'Normal order', make: base },
  renamed: { label: 'API renamed name to fullName', make: () => ({ ...base(), customer: { fullName: 'Ana' } }) },
  zeros: { label: 'Stock 0, no discount', make: () => ({ ...base(), item: { name: 'Steel kettle', stock: 0 }, discountPct: 0 }) },
  noAddress: { label: 'No address yet', make: () => ({ ...base(), shipping: null }) },
};

const card = (rows) => `<div style="padding:12px 14px;border:1px solid #ddd8ce;border-radius:10px;background:#fff;color:#1f1d1a;font:13.5px/1.5 system-ui,sans-serif;">${rows}</div>`;

const renderBroken = (o) => card(`
  <p style="margin:0 0 6px;font-weight:700;">Hi ${o?.customer?.name || ''},</p>
  <p style="margin:0;">${o?.item?.name || ''}: ${o?.item?.stock || 'Unknown'} in stock</p>
  <p style="margin:0;">${o?.discountPct || 10}% off today</p>
  <p style="margin:0;">Ships to ${o?.shipping?.city || ''}.</p>`);

const parseOrder = (o) => {
  const fail = (path) => { throw new Error(`${path} is missing or the wrong type`); };
  if (typeof o.customer?.name !== 'string') fail('customer.name');
  if (typeof o.item?.name !== 'string') fail('item.name');
  if (typeof o.item?.stock !== 'number') fail('item.stock');
  if (typeof o.discountPct !== 'number') fail('discountPct');
  if (o.shipping !== null && typeof o.shipping?.city !== 'string') fail('shipping.city');
  return { name: o.customer.name, item: o.item.name, stock: o.item.stock, discountPct: o.discountPct, city: o.shipping?.city ?? null };
};

const renderFixed = (o) => card(`
  <p style="margin:0 0 6px;font-weight:700;">Hi ${o.name},</p>
  <p style="margin:0;">${o.item}: ${o.stock === 0 ? 'Out of stock' : `${o.stock} in stock`}</p>
  ${o.discountPct > 0 ? `<p style="margin:0;">${o.discountPct}% off today</p>` : ''}
  <p style="margin:0;">${o.city === null ? 'No shipping address yet. <a href="#" style="color:#1f5f9f;">Add one</a>' : `Ships to ${o.city}.`}</p>`);

const problems = (text, raw) => [
  /Hi ,/.test(text) && 'The greeting has no name',
  raw.item?.stock === 0 && /Unknown in stock/.test(text) && 'Stock of 0 shows as "Unknown"',
  raw.discountPct === 0 && /% off/.test(text) && 'A discount of 0 shows as "10% off"',
  /Ships to \./.test(text) && 'The address line is blank',
].filter(Boolean);

let teardown = null;

function setup(vp, mode, key = 'normal', reported = []) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const raw = SCENARIOS[key].make();

  let html;
  if (!fixed) html = renderBroken(raw);
  else {
    try { html = renderFixed(parseOrder(raw)); } catch (err) {
      reported = [...reported, err.message];
      html = card('<p style="margin:0 0 4px;font-weight:700;">We couldn\'t load this order.</p><p style="margin:0;color:#555;">Try again in a moment. We\'ve been told about the problem.</p>');
    }
  }

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:6px;" role="group" aria-label="API response">
      ${Object.entries(SCENARIOS).map(([k, v]) => `<button type="button" data-scenario="${k}" aria-pressed="${k === key}" style="${BTN}">${v.label}</button>`).join('')}
    </div>
    <pre style="margin:10px 0;padding:8px 10px;border-radius:6px;background:var(--casebook-bg);border:1px solid var(--casebook-border);${MONO}color:var(--casebook-ink);white-space:pre-wrap;overflow-wrap:anywhere;">${JSON.stringify(raw)}</pre>
    <div data-card>${html}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin-top:10px;font-size:12.5px;">
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Wrong on screen</div><div data-problems style="margin-top:2px;"></div></div>
      <div style="padding:8px 10px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Errors reported to monitoring so far</div><div data-reported style="margin-top:2px;color:var(--casebook-ink);"></div></div>
    </div>`;

  const found = problems(vp.querySelector('[data-card]').textContent.replace(/\s+/g, ' '), raw);
  const pOut = vp.querySelector('[data-problems]');
  pOut.style.color = found.length ? BAD : OK;
  pOut.innerHTML = found.length ? found.join('<br>') : 'Nothing';
  vp.querySelector('[data-reported]').innerHTML = reported.length
    ? `${reported.length}: ${reported.map((r) => `<span style="${MONO}">${r}</span>`).join(', ')}`
    : '0';

  vp.querySelectorAll('[data-scenario]').forEach((b) => b.addEventListener('click', () => setup(vp, mode, b.dataset.scenario, reported), { signal: ac.signal }));
  vp.querySelector('[data-card] a')?.addEventListener('click', (e) => e.preventDefault(), { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
