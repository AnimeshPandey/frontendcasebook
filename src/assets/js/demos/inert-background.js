import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const PRODUCTS = ['Running shoes', 'Rain jacket', 'Trail socks'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-check style="${BTN}font-weight:600;">Check every background link</button>
    </div>
    <div data-stage style="position:relative;margin-top:10px;min-height:230px;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;background:var(--casebook-bg);">
      <div data-panel role="region" aria-label="Filters" hidden style="position:absolute;inset:0 0 0 auto;width:min(220px,70%);z-index:2;padding:12px;background:var(--casebook-surface-2, var(--casebook-bg));border-inline-start:1px solid var(--casebook-border);font-size:13px;color:var(--casebook-ink);">
        <div style="font-weight:700;margin-bottom:6px;">Filters</div>
        <label style="display:flex;gap:6px;align-items:center;min-height:36px;"><input type="checkbox" style="width:18px;height:18px;"> In stock</label>
        <label style="display:flex;gap:6px;align-items:center;min-height:36px;"><input type="checkbox" style="width:18px;height:18px;"> On sale</label>
        <button type="button" data-close style="${BTN}margin-top:6px;">Close</button>
      </div>
      <div data-scrim hidden style="position:absolute;inset:0;z-index:1;background:rgba(0,0,0,.35);"></div>
      <div data-bg style="padding:12px;font-size:13px;color:var(--casebook-ink);">
        <button type="button" data-open style="${BTN}">Open filters</button>
        <ul style="margin:10px 0 0;padding-left:18px;line-height:2;">
          ${PRODUCTS.map((p, i) => `<li><a href="#product-${i}" data-link style="color:var(--casebook-ink);">${p}</a></li>`).join('')}
        </ul>
      </div>
    </div>
    <p data-focus role="status" style="margin:8px 0 0;min-height:20px;font-size:12.5px;color:var(--casebook-ink-muted);">Open the panel, then press Tab.</p>
    <div data-table style="margin-top:6px;font-size:12.5px;"></div>`;

  const $ = (s) => vp.querySelector(s);
  const bg = $('[data-bg]');
  const panel = $('[data-panel]');
  // Panel comes first in DOM order, so Tab from Close walks into the background.
  bg.before(panel);
  let open = false;

  const hidden = (el) => !!el.closest('[aria-hidden="true"], [inert]');
  const name = (el) => el.getAttribute('aria-label') || el.textContent.trim();

  const show = () => {
    open = true;
    panel.hidden = false;
    $('[data-scrim]').hidden = false;
    panel.querySelector('input').focus();
    if (fixed) bg.inert = true;
    else bg.setAttribute('aria-hidden', 'true');
  };
  const hide = () => {
    open = false;
    panel.hidden = true;
    $('[data-scrim]').hidden = true;
    bg.inert = false;
    bg.removeAttribute('aria-hidden');
    $('[data-open]').focus();
  };

  $('[data-open]').addEventListener('click', show, { signal: ac.signal });
  $('[data-close]').addEventListener('click', hide, { signal: ac.signal });
  vp.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) hide(); }, { signal: ac.signal });
  vp.querySelectorAll('[data-link]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    $('[data-focus]').textContent = open ? `Clicked "${name(a)}" behind the open panel.` : `Opened "${name(a)}".`;
  }, { signal: ac.signal }));

  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (!open || !vp.contains(el) || el.closest('[data-check]')) return;
    const out = $('[data-focus]');
    if (bg.contains(el)) {
      out.innerHTML = `<strong style="color:${BAD};">Focus is on "${name(el)}" behind the panel.</strong> ${hidden(el) ? 'Screen readers can\'t read it, so they announce nothing.' : ''}`;
    } else {
      out.innerHTML = `Focus is on "${name(el)}" in the panel. <span style="color:${OK};">Readable.</span>`;
    }
  }, { signal: ac.signal });

  $('[data-check]').addEventListener('click', () => {
    if (!open) show();
    const rows = [...bg.querySelectorAll('a, button')].map((el) => {
      el.focus({ preventScroll: true });
      const took = document.activeElement === el;
      return { name: name(el), took, read: !hidden(el) };
    });
    panel.querySelector('input').focus({ preventScroll: true });
    const cell = (v, good) => `<td style="padding:4px 8px;color:${v === good ? OK : BAD};font-weight:600;">${v ? 'Yes' : 'No'}</td>`;
    $('[data-table]').innerHTML = `<table style="border-collapse:collapse;width:100%;color:var(--casebook-ink);">
      <thead><tr><th scope="col" style="text-align:start;padding:4px 8px;">Background element</th><th scope="col" style="text-align:start;padding:4px 8px;">Takes focus</th><th scope="col" style="text-align:start;padding:4px 8px;">Screen readers read it</th></tr></thead>
      <tbody>${rows.map((r) => `<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:4px 8px;">${r.name}</td>${cell(r.took, false)}${cell(r.read, false)}</tr>`).join('')}</tbody></table>`;
    const leaks = rows.filter((r) => r.took).length;
    $('[data-focus]').textContent = leaks
      ? `${leaks} of ${rows.length} background elements still take focus while screen readers can't read them.`
      : `None of the ${rows.length} background elements take focus while the panel is open.`;
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
