import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const LINK = 'display:block;width:100%;text-align:left;background:none;border:0;padding:8px 6px;font:inherit;font-size:13px;color:var(--casebook-ink);cursor:pointer;';
const PRODUCTS = ['Linen shirt', 'Canvas tote', 'Wool beanie', 'Rain jacket', 'Denim apron', 'Leather belt', 'Cotton socks', 'Silk scarf', 'Trail shorts', 'Field vest', 'Knit cardigan', 'Chore coat', 'Oxford shirt', 'Canvas cap', 'Fleece pullover', 'Market bag', 'Wool scarf', 'Swim shorts', 'Work pants', 'Bucket hat', 'Mohair sweater', 'Puffer vest', 'Linen trousers', 'Sun hat'];
const SECTIONS = ['New in', 'Shirts', 'Knitwear', 'Jackets', 'Trousers', 'Shorts', 'Accessories', 'Bags', 'Hats', 'Socks', 'Sale', 'Gift cards', 'Stores', 'Help'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const on = (el, ev, fn) => el.addEventListener(ev, fn, { signal: ac.signal });
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-check style="${BTN}font-weight:600;">Scroll, open, close</button>
    </div>
    <div data-frame style="position:relative;contain:layout paint;overflow-anchor:none;height:300px;margin-top:10px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <div data-page style="height:100%;overflow:auto;${fixed ? 'scrollbar-gutter:stable;' : ''}">
        <div data-content style="padding:0 10px 10px;background:var(--casebook-bg);">
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--casebook-border);">
            <strong style="font-size:14px;color:var(--casebook-ink);">Northwind</strong>
            <button type="button" data-open aria-expanded="false" aria-controls="rnd-drawer" style="${BTN}">☰ Menu</button>
          </div>
          <ul style="list-style:none;margin:0;padding:0;font-size:13px;">
            ${PRODUCTS.map((p, i) => `<li style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--casebook-border);"><button type="button" style="${LINK}flex:1;">${p}</button><span style="color:var(--casebook-ink-muted);padding-right:2px;">$${(24 + i * 7) % 90 + 20}</span></li>`).join('')}
          </ul>
        </div>
      </div>
      <div data-backdrop hidden style="position:absolute;inset:0;background:rgba(0,0,0,.35);"></div>
      <div id="rnd-drawer" data-drawer role="dialog" aria-modal="true" aria-label="Menu" hidden style="position:absolute;top:0;bottom:0;left:0;width:min(230px,78%);flex-direction:column;background:var(--casebook-bg);border-right:1px solid var(--casebook-border);">
        <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border-bottom:1px solid var(--casebook-border);">
          <strong style="font-size:13px;color:var(--casebook-ink);">Menu</strong>
          <button type="button" data-close style="${BTN}">Close</button>
        </div>
        <ul style="list-style:none;margin:0;padding:0 6px;overflow:auto;flex:1;${fixed ? 'overscroll-behavior:contain;' : ''}">
          ${SECTIONS.map((s) => `<li><button type="button" style="${LINK}">${s}</button></li>`).join('')}
        </ul>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Scroll position after closing</div><div data-pos style="font-size:16px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Focus after closing</div><div data-focus style="font-size:16px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Buttons behind reachable by Tab</div><div data-tab style="font-size:16px;font-weight:700;">-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Scroll the shop, then open and close the menu.</p>`;

  const $ = (s) => vp.querySelector(s);
  const page = $('[data-page]');
  const content = $('[data-content]');
  const drawer = $('[data-drawer]');
  const backdrop = $('[data-backdrop]');
  const openBtn = $('[data-open]');
  const set = (k, text, bad) => { const el = $(`[data-${k}]`); el.textContent = text; el.style.color = bad ? BAD : OK; };
  let before = 0;
  let isOpen = false;

  const open = () => {
    if (isOpen) return;
    isOpen = true;
    before = Math.round(page.scrollTop);
    page.style.overflow = 'hidden';
    if (fixed) page.inert = true;
    else Object.assign(content.style, { position: 'fixed', top: '0', left: '0', right: '0' });
    backdrop.hidden = false;
    drawer.hidden = false;
    drawer.style.display = 'flex';
    openBtn.setAttribute('aria-expanded', 'true');
    $('[data-close]').focus({ preventScroll: true });
    const reach = [...page.querySelectorAll('button')].filter((b) => !b.closest('[inert]')).length;
    set('tab', String(reach), reach > 0);
  };

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    drawer.hidden = true;
    drawer.style.display = '';
    backdrop.hidden = true;
    openBtn.setAttribute('aria-expanded', 'false');
    page.style.overflow = 'auto';
    page.inert = false;
    Object.assign(content.style, { position: '', top: '', left: '', right: '' });
    if (fixed) openBtn.focus({ preventScroll: true });
    const back = document.activeElement === openBtn;
    set('focus', back ? 'Back on Menu' : 'Lost', !back);
    const now = Math.round(page.scrollTop);
    const lost = before > 40 && now < before - 20;
    set('pos', lost ? `Lost: back to ${now} px` : `Kept at ${now} px`, lost);
    $('[data-status]').textContent = lost
      ? `You were ${before} px down the list. Closing the menu sent you back to the top.`
      : `You were ${before} px down the list, and you still are.`;
  };

  on(openBtn, 'click', open);
  on($('[data-close]'), 'click', close);
  on(backdrop, 'click', close);
  if (fixed) on(drawer, 'keydown', (e) => { if (e.key === 'Escape') close(); });
  on($('[data-check]'), 'click', () => {
    close();
    page.scrollTo({ top: 640, behavior: PRM ? 'auto' : 'smooth' });
    $('[data-status]').textContent = 'Scrolling to the middle of the list…';
    later(() => { open(); $('[data-status]').textContent = 'Menu open.'; }, 700);
    later(close, 1700);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
