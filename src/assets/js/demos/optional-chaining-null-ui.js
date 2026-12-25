import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const base = () => ({ customer: { name: 'Ana' }, item: { name: 'Steel kettle', stock: 3 }, discountPct: 15, shipping: { city: 'Porto' } });
const SCENARIOS = {
  normal: { label: 'Normal order', make: base },
  renamed: { label: 'API renamed name to fullName', make: () => ({ ...base(), customer: { fullName: 'Ana' } }) },
  zeros: { label: 'Stock 0, no discount', make: () => ({ ...base(), item: { name: 'Steel kettle', stock: 0 }, discountPct: 0 }) },
  noAddress: { label: 'No address yet', make: () => ({ ...base(), shipping: null }) },
};

const card = (rows) => `<div class="dk-p-12-14 dk-border dk-r-10 dk-bg-surface dk-ink dk-font-13-5-1-5-system-ui-sans-serif">${rows}</div>`;

const renderBroken = (o) => card(`
  <p class="dk-m-b6 dk-fw-700">Hi ${o?.customer?.name || ''},</p>
  <p class="dk-m-0">${o?.item?.name || ''}: ${o?.item?.stock || 'Unknown'} in stock</p>
  <p class="dk-m-0">${o?.discountPct || 10}% off today</p>
  <p class="dk-m-0">Ships to ${o?.shipping?.city || ''}.</p>`);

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
  <p class="dk-m-b6 dk-fw-700">Hi ${o.name},</p>
  <p class="dk-m-0">${o.item}: ${o.stock === 0 ? 'Out of stock' : `${o.stock} in stock`}</p>
  ${o.discountPct > 0 ? `<p class="dk-m-0">${o.discountPct}% off today</p>` : ''}
  <p class="dk-m-0">${o.city === null ? 'No shipping address yet. <a class="dk-c-accent" href="#">Add one</a>' : `Ships to ${o.city}.`}</p>`);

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
      html = card('<p class="dk-m-b4 dk-fw-700">We couldn\'t load this order.</p><p class="dk-m-0 dk-muted">Try again in a moment. We\'ve been told about the problem.</p>');
    }
  }

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-6" role="group" aria-label="API response">
      ${Object.entries(SCENARIOS).map(([k, v]) => `<button class="dk-btn" type="button" data-scenario="${k}" aria-pressed="${k === key}">${v.label}</button>`).join('')}
    </div>
    <pre class="dk-m-10-0 dk-p-8-10 dk-r-6 dk-bg dk-border dk-mono dk-fs-12 dk-ink dk-pre-wrap dk-break">${JSON.stringify(raw)}</pre>
    <div data-card>${html}</div>
    <div class="dk-grid dk-cols-200 dk-gap-8 dk-mt-10 dk-fs-12-5">
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-muted">Wrong on screen</div><div class="dk-mt-2" data-problems></div></div>
      <div class="dk-p-8-10 dk-border dk-r-8"><div class="dk-muted">Errors reported to monitoring so far</div><div class="dk-mt-2 dk-ink" data-reported></div></div>
    </div>`;

  const found = problems(vp.querySelector('[data-card]').textContent.replace(/\s+/g, ' '), raw);
  const pOut = vp.querySelector('[data-problems]');
  pOut.style.color = found.length ? BAD : OK; pOut.dataset.mark = found.length ? 'bad' : 'ok';
  pOut.innerHTML = found.length ? found.join('<br>') : 'Nothing';
  vp.querySelector('[data-reported]').innerHTML = reported.length
    ? `${reported.length}: ${reported.map((r) => `<span class="dk-mono dk-fs-12">${r}</span>`).join(', ')}`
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
