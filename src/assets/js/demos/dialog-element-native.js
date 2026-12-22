import { wireToggleDemo } from './_demo-utils.js';

let teardown = null;

const BTN = 'padding:8px 14px;border-radius:8px;font-size:13px;cursor:pointer;font-family:inherit;';
const GHOST = BTN + 'background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DANGER = BTN + 'background:var(--casebook-critical);color:var(--on-state);border:1px solid var(--casebook-critical);';
const BOX = 'background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);border-radius:12px;padding:20px;width:min(92vw,380px);box-shadow:0 12px 40px rgba(28,23,20,.25);';

function panel() {
  return `
    <div style="background:var(--casebook-surface-2);border-radius:10px;padding:16px;">
      <p style="margin:0 0 10px;font-weight:600;color:var(--casebook-ink);">Project: checkout-redesign</p>
      <div style="display:flex;flex-wrap:wrap;gap:8px;">
        <button type="button" style="${GHOST}">Rename</button>
        <button type="button" style="${GHOST}">Share link</button>
        <button type="button" id="cbk-den-open" data-own-look style="${DANGER}">Delete project</button>
      </div>
    </div>
    <ol id="cbk-den-log" aria-live="polite" style="margin:12px 0 0;padding-left:20px;font-size:12.5px;color:var(--casebook-ink-muted);min-height:60px;"></ol>`;
}

function body(idPrefix) {
  return `
    <h3 id="${idPrefix}-title" style="margin:0 0 6px;font-size:17px;">Delete checkout-redesign?</h3>
    <p style="margin:0 0 12px;font-size:13.5px;color:var(--casebook-ink-muted);">This removes the project and its 14 saved views.</p>
    <p data-focus style="margin:0 0 14px;font-size:12px;font-family:var(--casebook-mono,monospace);color:var(--casebook-ink-faint);">Focus is on: …</p>`;
}

function label(el) {
  if (!el || el === document.body) return 'the page body';
  const text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 32);
  return `${el.tagName.toLowerCase()} "${text || el.tagName.toLowerCase()}"`;
}

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: ac.signal });
  teardown = () => ac.abort();

  vp.innerHTML = panel() + (mode === 'broken'
    ? `<div id="cbk-den-overlay" style="position:fixed;inset:0;background:rgba(28,23,20,.55);display:none;align-items:center;justify-content:center;z-index:1000;">
         <div id="cbk-den-box" style="${BOX}">${body('cbk-den-div')}
           <div style="display:flex;gap:8px;justify-content:flex-end;">
             <button type="button" data-close="cancel" style="${GHOST}">Cancel</button>
             <button type="button" data-close="delete" data-own-look style="${DANGER}">Delete</button>
           </div>
         </div>
       </div>`
    : `<style>#cbk-den-dialog::backdrop{background:rgba(28,23,20,.55);}</style>
       <dialog id="cbk-den-dialog" aria-labelledby="cbk-den-dlg-title" style="${BOX}">${body('cbk-den-dlg')}
         <form method="dialog" style="display:flex;gap:8px;justify-content:flex-end;margin:0;">
           <button value="cancel" autofocus style="${GHOST}">Cancel</button>
           <button value="delete" data-own-look style="${DANGER}">Delete</button>
         </form>
       </dialog>`);

  const log = vp.querySelector('#cbk-den-log');
  const push = (msg) => {
    const li = document.createElement('li');
    li.textContent = msg;
    log.append(li);
    while (log.children.length > 5) log.firstElementChild.remove();
  };
  const trigger = vp.querySelector('#cbk-den-open');
  const box = vp.querySelector(mode === 'broken' ? '#cbk-den-box' : '#cbk-den-dialog');
  const readout = box.querySelector('[data-focus]');
  let open = false;

  const isOpen = () => (mode === 'fixed' ? box.open : open);
  const showFocus = () => {
    const el = document.activeElement;
    const inside = box.contains(el);
    readout.textContent = `Focus is on: ${label(el)}${inside ? '' : ' (BEHIND the modal)'}`;
    readout.style.color = inside ? 'var(--casebook-ink-faint)' : 'var(--casebook-critical)';
    return inside;
  };
  on(document, 'focusin', () => {
    if (isOpen() && !showFocus()) push(`Tab left the modal: focus is on ${label(document.activeElement)} behind the overlay.`);
  });

  if (mode === 'broken') {
    const overlay = vp.querySelector('#cbk-den-overlay');
    const close = (how) => {
      open = false;
      overlay.style.display = 'none';
      push(`Closed with "${how}". Focus is on ${label(document.activeElement)}.`);
    };
    on(trigger, 'click', () => {
      open = true;
      overlay.style.display = 'flex';
      push('Opened. Focus never moved: it is still on the Delete project button behind the overlay.');
      showFocus();
    });
    overlay.querySelectorAll('[data-close]').forEach((b) => on(b, 'click', () => close(b.dataset.close)));
    on(document, 'keydown', (e) => { if (open && e.key === 'Escape') push('Escape pressed: nothing happened.'); });
  } else {
    const dlg = box;
    on(trigger, 'click', () => {
      dlg.returnValue = '';
      dlg.showModal();
      push('Opened with showModal(). The page behind is inert and focus moved to Cancel.');
      showFocus();
    });
    on(dlg, 'cancel', () => push('Escape pressed: the browser fired cancel, then close.'));
    on(dlg, 'close', () => {
      setTimeout(() => push(`Closed with returnValue "${dlg.returnValue || '(none)'}". Focus is back on ${label(document.activeElement)}.`));
    });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
