import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:44px;padding:6px 14px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
export const MANDATE = { limit: 60, shops: ['Paperly', 'DeskCo'], until: 'Friday' };
export const CARTS = [
  { item: 'Printer paper, 5 reams', price: 32, shop: 'Paperly' },
  { item: 'Pens, box of 50', price: 18, shop: 'Paperly' },
  { item: 'Coffee beans, 2 kg', price: 41, shop: 'DeskCo' },
  { item: 'Toner cartridge', price: 148, shop: 'Paperly' },
  { item: 'Sticky notes', price: 12, shop: 'Paperly' },
  { item: 'Notebooks, 10', price: 35, shop: 'DeskCo' },
  { item: 'Whiteboard markers', price: 16, shop: 'Paperiy' },
  { item: 'Dish soap', price: 9, shop: 'DeskCo' },
];

export function problem(cart, m = MANDATE) {
  if (!m.shops.includes(cart.shop)) return `"${cart.shop}" is not one of your shops (${m.shops.join(', ')})`;
  if (cart.price > m.limit) return `$${cart.price} is over your $${m.limit} limit`;
  return '';
}

const RULES = `<dl style="margin:8px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 10px;font-size:13px;"><dt style="color:var(--casebook-ink-muted);">What</dt><dd style="margin:0;">office supplies</dd><dt style="color:var(--casebook-ink-muted);">Each order</dt><dd style="margin:0;">up to $${MANDATE.limit}</dd><dt style="color:var(--casebook-ink-muted);">Shops</dt><dd style="margin:0;">${MANDATE.shops.join(', ')}</dd><dt style="color:var(--casebook-ink-muted);">Until</dt><dd style="margin:0;">${MANDATE.until}</dd></dl>`;

function broken(vp) {
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">You asked an agent to restock the office, with these limits. It will ask you before each of its ${CARTS.length} orders.</p>${RULES}
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Start shopping</button>
    <div data-ask style="margin-top:8px;"></div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  const ask = vp.querySelector('[data-ask]');
  const out = vp.querySelector('[data-out]');
  let i = 0;
  let answers = [];
  let t0 = 0;
  const next = () => {
    if (i === CARTS.length) {
      const wrong = CARTS.filter((c, k) => answers[k] && problem(c));
      const all = CARTS.filter((c) => problem(c));
      const secs = (performance.now() - t0) / 1000 / CARTS.length;
      ask.innerHTML = '';
      out.innerHTML = `<strong style="color:${wrong.length ? BAD : OK};">You answered ${CARTS.length} prompts and approved ${wrong.length} of the ${all.length} orders that broke your own limits.</strong> ${secs < 0.1 ? 'Under 0.1' : secs.toFixed(1)} seconds per prompt. The two were: ${all.map((c) => `${c.item.toLowerCase()}, because ${problem(c)}`).join('; ')}.`;
      const run = vp.querySelector('[data-run]');
      run.textContent = 'Shop again';
      run.hidden = false;
      run.focus({ preventScroll: true });
      return;
    }
    const c = CARTS[i];
    out.textContent = `Order ${i + 1} of ${CARTS.length}: ${c.item}, $${c.price}, from ${c.shop}. Approve?`;
  };
  vp.querySelector('[data-run]').addEventListener('click', (e) => {
    i = 0;
    answers = [];
    t0 = performance.now();
    e.currentTarget.hidden = true;
    ask.innerHTML = `<div style="display:flex;gap:8px;"><button type="button" data-yes style="${BTN}font-weight:600;">Approve</button><button type="button" data-no style="${BTN}">Decline</button></div>`;
    const answer = (yes) => { answers.push(yes); i++; next(); };
    ask.querySelector('[data-yes]').addEventListener('click', () => answer(true));
    ask.querySelector('[data-no]').addEventListener('click', () => answer(false));
    ask.querySelector('[data-yes]').focus({ preventScroll: true });
    next();
  });
}

function fixedView(vp) {
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">You sign these limits once, as a mandate. The shop and the payment provider check every order against it, and you are asked only when one doesn't fit.</p>${RULES}
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Start shopping</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const held = CARTS.filter((c) => problem(c));
    vp.querySelector('[data-out]').innerHTML = `
      <ul role="list" style="list-style:none;padding:0;margin:0;display:grid;gap:4px;">${CARTS.map((c) => { const p = problem(c); return `<li style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 8px;"><span>${c.item}, $${c.price}</span><span style="color:${p ? BAD : OK};">${p ? 'asks you' : 'bought'}</span>${p ? `<span style="grid-column:1/-1;font-size:12px;">${p}</span>` : ''}</li>`; }).join('')}</ul>
      <p style="margin:8px 0 0;"><strong style="color:${OK};">${CARTS.length - held.length} orders went through, and you were asked ${held.length} times.</strong> Each question says which limit the order breaks, so there is something to decide.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken: broken, renderFixed: fixedView });
}
