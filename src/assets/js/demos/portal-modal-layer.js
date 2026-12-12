import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const FILES = [['Brand guidelines', '#E9C9A8'], ['Pitch deck', '#BFD8C9']];
const ACTIONS = ['Rename', 'Duplicate', 'Move to trash'];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';
  const stats = { tries: 0, ran: 0, accidental: 0 };
  let open = null;

  vp.style.position = 'relative';
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-try style="${BTN}font-weight:600;">Duplicate with mouse, then keyboard</button>
      <button type="button" data-clear style="${BTN}">Clear log</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:10px;">
      ${FILES.map(([name, bg], i) => `
        <div data-card="${i}" style="border:1px solid var(--casebook-border);border-radius:12px;overflow:hidden;cursor:pointer;background:var(--casebook-bg);">
          <div aria-hidden="true" style="height:64px;background:${bg};"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:8px 10px;">
            <span style="font-size:13px;font-weight:600;color:var(--casebook-ink);">${name}</span>
            <button type="button" data-trigger="${i}" aria-haspopup="menu" aria-expanded="false" aria-label="More actions for ${name}" style="${BTN}padding:2px 9px;font-size:15px;line-height:1;">⋯</button>
          </div>
        </div>`).join('')}
    </div>
    <ol data-log aria-label="Event log" style="margin:10px 0 0;padding:8px 10px 8px 28px;min-height:96px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12.5px;line-height:1.45;color:var(--casebook-ink);"></ol>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Menu actions that ran</div><div data-ran style="font-size:18px;font-weight:700;">0 of 0</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Files opened by accident</div><div data-acc style="font-size:18px;font-weight:700;">0</div></div>
    </div>
    <div data-portal style="position:absolute;inset:0;pointer-events:none;"></div>`;

  const $ = (s) => vp.querySelector(s);
  const portal = $('[data-portal]');
  const log = (html, ok) => {
    $('[data-log]').insertAdjacentHTML('beforeend', `<li style="margin:2px 0;color:${ok === undefined ? 'var(--casebook-ink)' : ok ? OK : BAD};">${html}</li>`);
  };
  const metrics = () => {
    $('[data-ran]').textContent = `${stats.ran} of ${stats.tries}`;
    $('[data-ran]').style.color = stats.ran < stats.tries ? BAD : OK;
    $('[data-acc]').textContent = stats.accidental;
    $('[data-acc]').style.color = stats.accidental ? BAD : OK;
  };

  const openFile = (i, why) => {
    if (why) {
      stats.accidental++;
      log(`Card <code>onClick</code> ran too, because the menu is the card's child in the React tree. Opened "${FILES[i][0]}".`, false);
    } else log(`Opened "${FILES[i][0]}".`);
    metrics();
  };

  const close = (focusBack) => {
    if (!open) return;
    open.menu.remove();
    open.trigger.setAttribute('aria-expanded', 'false');
    if (focusBack) open.trigger.focus();
    open = null;
  };

  const show = (i, trigger) => {
    close();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', `Actions for ${FILES[i][0]}`);
    const vr = vp.getBoundingClientRect();
    const r = trigger.getBoundingClientRect();
    const w = 170;
    menu.style.cssText = `position:absolute;top:${r.bottom - vr.top + 4}px;left:${Math.max(4, Math.min(r.right - vr.left - w, vr.width - w - 4))}px;width:${w}px;padding:4px;border-radius:8px;background:var(--casebook-bg);border:1px solid var(--casebook-border);box-shadow:0 8px 24px rgba(0,0,0,.18);pointer-events:auto;z-index:3;`;
    menu.innerHTML = ACTIONS.map((a) => `<button type="button" role="menuitem" tabindex="-1" data-act="${a}" style="display:block;width:100%;text-align:left;padding:7px 9px;border:0;border-radius:6px;background:none;font:inherit;font-size:13px;color:var(--casebook-ink);cursor:pointer;">${a}</button>`).join('');
    portal.append(menu);
    trigger.setAttribute('aria-expanded', 'true');
    open = { i, trigger, menu, card: trigger.closest('[data-card]') };
    const items = [...menu.querySelectorAll('[role=menuitem]')];
    items[0].focus();
    menu.addEventListener('keydown', (e) => {
      const k = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); items[(k + 1) % items.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); items[(k - 1 + items.length) % items.length].focus(); }
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(true); }
    });
    menu.addEventListener('click', (e) => {
      const item = e.target.closest('[data-act]');
      if (!item) return;
      const at = open.i;
      stats.ran++;
      log(`${item.dataset.act} ran on "${FILES[at][0]}".`, true);
      close(true);
      if (fixed) log('The menu stopped propagation, so the card stayed closed.', true);
      else openFile(at, 'react-tree');
      metrics();
    });
    menu.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-act]')) { stats.tries++; metrics(); }
    });
    menu.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-act]')) { stats.tries++; metrics(); }
    });
  };

  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    const t = e.target;
    const inside = open.card.contains(t) || (fixed && open.menu.contains(t));
    if (inside) return;
    if (open.menu.contains(t)) {
      const item = t.closest('[data-act]');
      log(`pointerdown on "${item ? item.dataset.act : 'the menu'}": the click-outside check asked <code>card.contains(target)</code>, got false, and closed the menu. The click never reached the item.`, false);
    }
    close();
  }, { signal: ac.signal, capture: true });

  vp.querySelectorAll('[data-card]').forEach((card) => card.addEventListener('click', (e) => {
    const trig = e.target.closest('[data-trigger]');
    if (trig) {
      e.stopPropagation();
      if (open?.trigger === trig) close(true);
      else show(Number(trig.dataset.trigger), trig);
      return;
    }
    openFile(Number(card.dataset.card));
  }, { signal: ac.signal }));

  $('[data-clear]').addEventListener('click', () => {
    $('[data-log]').innerHTML = '';
    stats.tries = stats.ran = stats.accidental = 0;
    metrics();
  }, { signal: ac.signal });

  $('[data-try]').addEventListener('click', () => {
    const trig = $('[data-trigger="0"]');
    log('Mouse: open the menu and click Duplicate.');
    trig.click();
    later(() => {
      const item = open?.menu.querySelector('[data-act="Duplicate"]');
      if (!item) return;
      item.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      if (item.isConnected) item.click();
      later(() => {
        log('Keyboard: open the menu, arrow down to Duplicate, press Enter.');
        trig.click();
        later(() => {
          const kItem = open?.menu.querySelector('[data-act="Duplicate"]');
          if (!kItem) return;
          kItem.focus();
          kItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
          kItem.click();
        }, 500);
      }, 700);
    }, 500);
  }, { signal: ac.signal });
  metrics();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
