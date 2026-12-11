import { wireToggleDemo } from './_demo-utils.js';

const ROWS = ['Q3 roadmap', 'Hiring plan', 'Launch checklist'];
const ACTIONS = ['Rename', 'Duplicate', 'Delete'];
const HAS_POPOVER = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
const HAS_ANCHOR = typeof CSS !== 'undefined' && CSS.supports('position-area', 'bottom span-left');
const BTN = 'padding:2px 10px;border-radius:6px;font-size:15px;line-height:1.4;cursor:pointer;font-family:inherit;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MENU = 'min-width:150px;padding:4px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);color:var(--casebook-ink);box-shadow:0 8px 24px rgba(0,0,0,.18);';
const ITEM = 'display:block;width:100%;text-align:left;padding:7px 10px;border:0;border-radius:5px;background:none;color:inherit;font:inherit;font-size:13px;cursor:pointer;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const on = (el, type, fn, opts = {}) => el.addEventListener(type, fn, { ...opts, signal: ac.signal });
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';

  if (fixed && !HAS_POPOVER) {
    vp.innerHTML = '<p style="font-size:13.5px;color:var(--casebook-ink);">This browser doesn\'t support the Popover API, so the fixed mode can\'t run here.</p>';
    return;
  }

  const menuStyle = (i) => fixed
    ? `${MENU}margin:0;inset:auto;${HAS_ANCHOR ? `position-anchor:--cbk-pan-${i};position-area:bottom span-left;position-try-fallbacks:flip-block;margin-top:4px;` : ''}`
    : `${MENU}position:absolute;right:10px;top:calc(100% - 6px);z-index:10;`;

  vp.innerHTML = `
    <div data-card style="border:1px solid var(--casebook-border);border-radius:12px;overflow:hidden;background:var(--casebook-bg);">
      <div style="padding:9px 14px;font-size:12px;color:var(--casebook-ink-muted);border-bottom:1px solid var(--casebook-border);">Documents <span style="font-family:var(--casebook-mono,monospace);">(card: overflow: hidden)</span></div>
      ${ROWS.map((row, i) => `
        <div style="position:relative;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 14px;${i ? 'border-top:1px solid var(--casebook-border);' : ''}font-size:13.5px;color:var(--casebook-ink);">
          <span>${row}</span>
          <button type="button" data-trigger="${i}" aria-label="Actions for ${row}"
            ${fixed ? `popovertarget="cbk-pan-${i}" style="${BTN}anchor-name:--cbk-pan-${i};"` : `aria-expanded="false" aria-controls="cbk-pan-${i}" style="${BTN}"`}>⋯</button>
          <div id="cbk-pan-${i}" data-menu="${i}" ${fixed ? 'popover' : 'hidden'} style="${menuStyle(i)}">
            ${ACTIONS.map((a) => `<button type="button" data-action="${a}" style="${ITEM}">${a}</button>`).join('')}
          </div>
        </div>`).join('')}
    </div>
    <ol data-log aria-live="polite" style="list-style:none;margin:12px 0 0;padding:0;font-size:12.5px;color:var(--casebook-ink-muted);"></ol>`;

  const log = vp.querySelector('[data-log]');
  const menus = [...vp.querySelectorAll('[data-menu]')];
  const triggers = [...vp.querySelectorAll('[data-trigger]')];
  const isOpen = (m) => (fixed ? m.matches(':popover-open') : !m.hidden);
  const openCount = () => menus.filter(isOpen).length;

  const push = (msg) => {
    const li = document.createElement('li');
    li.textContent = msg;
    li.style.cssText = 'padding:4px 0;border-bottom:1px dashed var(--casebook-border);';
    log.prepend(li);
    while (log.children.length > 5) log.lastElementChild.remove();
  };

  const reach = (menu) => {
    const last = menu.lastElementChild;
    const r = last.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit) return '';
    return last.contains(hit) ? ' Delete is visible and clickable.' : ' Delete is cut off by the card\'s overflow: hidden.';
  };

  const opened = (i) => {
    const n = openCount();
    push(`Opened the menu for ${ROWS[i]}. Menus open: ${n}.${reach(menus[i])}`);
  };

  const place = (i) => {
    if (HAS_ANCHOR || !isOpen(menus[i])) return;
    const r = triggers[i].getBoundingClientRect();
    const m = menus[i];
    m.style.top = `${r.bottom + 4}px`;
    m.style.left = `${Math.max(8, r.right - m.offsetWidth)}px`;
  };

  const focusName = () => {
    const a = document.activeElement;
    return a?.getAttribute('aria-label') || a?.textContent?.trim() || a?.tagName.toLowerCase() || 'nothing';
  };

  if (fixed) {
    let escAt = -1;
    on(document, 'keydown', (e) => { if (e.key === 'Escape') escAt = performance.now(); }, { capture: true });
    menus.forEach((m, i) => {
      on(m, 'toggle', (e) => {
        if (e.newState === 'open') {
          place(i);
          opened(i);
        } else {
          const how = performance.now() - escAt < 400 ? 'Escape closed' : 'Closed';
          push(`${how} the menu for ${ROWS[i]}. Focus is on: ${focusName()}.`);
        }
      });
      m.querySelectorAll('[data-action]').forEach((b) => on(b, 'click', () => {
        m.hidePopover();
        push(`${b.dataset.action}: ${ROWS[i]}.`);
      }));
    });
    if (!HAS_ANCHOR) {
      on(window, 'resize', () => menus.forEach((_, i) => place(i)));
      on(window, 'scroll', () => menus.forEach((_, i) => place(i)), { capture: true, passive: true });
    }
    log.insertAdjacentHTML('beforebegin', `<p style="margin:10px 0 0;font-size:12px;color:var(--casebook-ink-muted);">${HAS_ANCHOR ? 'Positioned with CSS anchor positioning.' : 'Positioned from the toggle event: this browser has no anchor positioning.'}</p>`);
    return;
  }

  const setOpen = (i, open) => {
    menus[i].hidden = !open;
    triggers[i].setAttribute('aria-expanded', String(open));
  };
  triggers.forEach((t, i) => on(t, 'click', (e) => {
    e.stopPropagation();
    setOpen(i, menus[i].hidden);
    if (!menus[i].hidden) opened(i);
  }));
  menus.forEach((m, i) => m.querySelectorAll('[data-action]').forEach((b) => on(b, 'click', (e) => {
    e.stopPropagation();
    setOpen(i, false);
    triggers[i].focus();
    push(`${b.dataset.action}: ${ROWS[i]}.`);
  })));
  on(document, 'click', (e) => menus.forEach((m, i) => {
    if (!m.hidden && !m.contains(e.target)) setOpen(i, false);
  }));
  on(document, 'keydown', (e) => {
    if (e.key === 'Escape' && openCount()) push(`Escape pressed: nothing closed. Menus still open: ${openCount()}.`);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
