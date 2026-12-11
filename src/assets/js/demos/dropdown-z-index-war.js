import { wireToggleDemo } from './_demo-utils.js';

const STEPS = [10, 100, 9999, 99999, 2147483647];
const OPTIONS = ['Open', 'In review', 'Merged', 'Draft'];
const CARDS = [['Revenue', '$48.2k'], ['Active users', '3,914']];
const BTN = 'padding:6px 12px;border-radius:6px;font-size:13px;cursor:pointer;font-family:inherit;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

let teardown = null;

function reasons(el) {
  const s = getComputedStyle(el);
  const parent = el.parentElement ? getComputedStyle(el.parentElement).display : '';
  const r = [];
  if (s.position === 'fixed' || s.position === 'sticky') r.push(`position: ${s.position}`);
  else if (s.zIndex !== 'auto' && (s.position !== 'static' || /flex|grid/.test(parent))) r.push(`position: ${s.position} + z-index: ${s.zIndex}`);
  if (s.transform !== 'none') r.push('transform');
  if (parseFloat(s.opacity) < 1) r.push(`opacity: ${s.opacity}`);
  if (s.filter !== 'none') r.push('filter');
  if (s.isolation === 'isolate') r.push('isolation: isolate');
  if (/transform|opacity|filter/.test(s.willChange)) r.push(`will-change: ${s.willChange}`);
  if (/paint|layout|strict|content/.test(s.contain)) r.push(`contain: ${s.contain}`);
  return r;
}

const level = (el) => {
  const z = getComputedStyle(el).zIndex;
  return z === 'auto' ? 0 : Number(z);
};

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  let step = 0;
  let open = false;

  vp.innerHTML = `
    <div data-page style="position:relative;isolation:isolate;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-surface-2);">
      <div data-name="Toolbar" style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:8px;background:var(--casebook-bg);border:1px solid var(--casebook-border);transform:translateZ(0);">
        <button type="button" data-trigger aria-expanded="false" aria-controls="cbk-dzw-menu" style="${BTN}">Filter ▾</button>
        <span style="font-size:12.5px;color:var(--casebook-ink-muted);">Pull requests</span>
      </div>
      <p style="margin:14px 2px 8px;font-size:12px;color:var(--casebook-ink-muted);">This week</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;">
        ${CARDS.map(([name, value]) => `
          <div data-name="${name} card" style="position:relative;z-index:2;padding:14px;min-height:120px;border-radius:8px;background:var(--casebook-bg);border:1px solid var(--casebook-border);box-shadow:0 2px 6px rgba(0,0,0,.08);">
            <div style="font-size:12px;color:var(--casebook-ink-muted);">${name}</div>
            <div style="font-size:22px;font-weight:600;color:var(--casebook-ink);margin-top:6px;">${value}</div>
          </div>`).join('')}
      </div>
      ${mode === 'fixed' ? '<div data-overlay data-name="Overlay layer" style="position:absolute;inset:0;z-index:30;pointer-events:none;"></div>' : ''}
    </div>
    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;">
      <button type="button" data-raise style="${BTN}">Raise the menu's z-index</button>
      <span data-z style="${MONO}color:var(--casebook-ink-muted);"></span>
    </div>
    <p data-verdict aria-live="polite" style="margin:10px 0 4px;font-size:13px;color:var(--casebook-ink);min-height:2.6em;"></p>
    <ol data-chain style="list-style:none;margin:0;padding:0;${MONO}color:var(--casebook-ink-muted);"></ol>`;

  const page = vp.querySelector('[data-page]');
  const toolbar = vp.querySelector('[data-name="Toolbar"]');
  const trigger = vp.querySelector('[data-trigger]');
  const overlay = vp.querySelector('[data-overlay]');
  const verdict = vp.querySelector('[data-verdict]');
  const chain = vp.querySelector('[data-chain]');
  const zLabel = vp.querySelector('[data-z]');

  const menu = document.createElement('div');
  menu.id = 'cbk-dzw-menu';
  menu.dataset.name = 'Filter menu';
  menu.hidden = true;
  menu.style.cssText = 'position:absolute;width:190px;padding:6px;border-radius:8px;background:var(--casebook-bg);border:1px solid var(--casebook-border);box-shadow:0 8px 24px rgba(0,0,0,.18);pointer-events:auto;';
  menu.innerHTML = OPTIONS.map((o) => `
    <label data-name="${o} option" style="display:flex;align-items:center;gap:8px;padding:7px 8px;font-size:13px;color:var(--casebook-ink);cursor:pointer;">
      <input type="checkbox"> ${o}
    </label>`).join('');
  (overlay || toolbar).append(menu);

  const place = () => {
    if (!overlay) {
      menu.style.top = 'calc(100% + 4px)';
      menu.style.left = '8px';
      return;
    }
    const t = trigger.getBoundingClientRect();
    const p = page.getBoundingClientRect();
    menu.style.top = `${t.bottom - p.top - page.clientTop + 4}px`;
    menu.style.left = `${t.left - p.left - page.clientLeft}px`;
  };

  const describe = () => {
    zLabel.textContent = `menu z-index: ${STEPS[step]}`;
    menu.style.zIndex = STEPS[step];
    const rows = [];
    for (let el = menu; el && el !== vp; el = el.parentElement) {
      const r = reasons(el);
      if (r.length) rows.push(`${el.dataset.name || 'Demo page'}: ${r.join(', ')}`);
    }
    const outer = menu.closest('[data-page] > *');
    const card = vp.querySelector('[data-name$="card"]');
    rows.push(`competes with ${card.dataset.name}: ${reasons(card).join(', ')}`);
    chain.innerHTML = rows.map((r, i) => `<li style="padding:3px 0;${i === rows.length - 1 ? 'border-top:1px dashed var(--casebook-border);margin-top:4px;padding-top:6px;' : ''}">${i > 0 && i < rows.length - 1 ? 'inside ' : ''}${r}</li>`).join('');
    if (!open) {
      verdict.textContent = 'Open the Filter menu, then read the list of stacking contexts around it.';
      return;
    }
    const last = menu.lastElementChild.getBoundingClientRect();
    const hit = document.elementFromPoint(last.left + 40, last.top + last.height / 2);
    const winner = hit?.closest('[data-name]')?.dataset.name;
    const layer = `In the demo page, the menu counts as the ${outer.dataset.name.toLowerCase()} at level ${level(outer)}; the cards are at ${level(card)}.`;
    verdict.textContent = `${layer} ${winner ? `Topmost at the "Draft" option: ${winner}.` : ''}`;
  };

  const setOpen = (next, focusTrigger) => {
    open = next;
    menu.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    if (open) place();
    if (!open && focusTrigger) trigger.focus();
    describe();
  };

  trigger.addEventListener('click', () => setOpen(!open), { signal: ac.signal });
  vp.querySelector('[data-raise]').addEventListener('click', () => {
    step = (step + 1) % STEPS.length;
    describe();
  }, { signal: ac.signal });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) setOpen(false, true);
  }, { signal: ac.signal });
  document.addEventListener('pointerdown', (e) => {
    if (open && !menu.contains(e.target) && !trigger.contains(e.target) && !e.target.closest('[data-raise]')) setOpen(false);
  }, { signal: ac.signal });
  window.addEventListener('resize', () => open && place(), { signal: ac.signal });

  describe();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
