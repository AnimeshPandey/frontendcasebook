import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 10px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const ITEM = 'display:block;width:100%;text-align:left;min-height:36px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer;background:none;color:inherit;border:0;border-bottom:1px solid var(--casebook-border);';
const MENU = ['Home', 'Search', 'Orders', 'Wishlist', 'Account', 'Addresses', 'Payment methods', 'Notifications', 'Privacy', 'Help', 'Returns', 'Gift cards', 'Language', 'Sign out'];
const TABS = ['Home', 'Search', 'Orders', 'Account'];
const SETTINGS = ['Name', 'Email', 'Password', 'Delivery address'];
const ADVANCED = ['Two-step sign-in', 'Connected apps', 'Download my data', 'Marketing emails', 'Order SMS', 'Currency', 'Units', 'Accessibility', 'Beta features', 'Delete account', 'Session list', 'API keys', 'Linked cards', 'Tax ID'];
const TASKS = [['Open your orders', 'Orders'], ['Change your password', 'Password']];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let screen = 'Home';
  let menuOpen = false;
  let task = null;
  let taps = 0;
  let scanned = 0;
  vp.innerHTML = `
    <div style="display:flex;gap:6px;flex-wrap:wrap;">${TASKS.map(([l], i) => `<button type="button" data-task="${i}" style="${BTN}font-weight:600;">${l}</button>`).join('')}</div>
    <div data-phone style="margin:8px auto 0;max-width:280px;height:340px;display:flex;flex-direction:column;border:2px solid var(--casebook-border);border-radius:18px;overflow:hidden;position:relative;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');

  const body = () => {
    if (screen === 'Account') {
      const all = fixed ? SETTINGS : [...SETTINGS.slice(0, 2), ...ADVANCED.slice(0, 7), 'Password', ...ADVANCED.slice(7), SETTINGS[3]];
      const list = all.map((s) => `<button type="button" data-go="${s}" style="${ITEM}">${s}</button>`).join('');
      return fixed ? `${list}<details style="padding:4px 10px;font-size:13px;"><summary style="min-height:32px;cursor:pointer;">Advanced settings (${ADVANCED.length})</summary>${ADVANCED.map((s) => `<div style="padding:4px 0;">${s}</div>`).join('')}</details>` : list;
    }
    return `<p style="margin:0;padding:12px;font-size:13px;">${screen === 'Password' ? 'Change password: current, new, confirm.' : `${screen} screen.`}</p>`;
  };

  const draw = () => {
    $('[data-phone]').innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;padding:6px 8px;border-bottom:1px solid var(--casebook-border);">
        ${fixed ? '' : `<button type="button" data-menu aria-expanded="${menuOpen}" aria-label="Menu" style="${BTN}min-height:36px;min-width:40px;">☰</button>`}
        <strong style="font-size:13px;">${screen}</strong>
      </div>
      <div style="flex:1;overflow:auto;">${body()}</div>
      ${fixed ? `<nav aria-label="Main" style="display:grid;grid-template-columns:repeat(4,1fr);border-top:1px solid var(--casebook-border);">${TABS.map((t) => `<button type="button" data-go="${t}" aria-current="${screen === t ? 'page' : 'false'}" style="${ITEM}border:0;text-align:center;font-size:12px;${screen === t ? 'font-weight:700;' : ''}">${t}</button>`).join('')}</nav>` : ''}
      ${menuOpen ? `<nav aria-label="Menu" style="position:absolute;inset:44px 30% 0 0;overflow:auto;background:var(--casebook-bg);border-right:1px solid var(--casebook-border);">${MENU.map((m) => `<button type="button" data-go="${m}" style="${ITEM}">${m}</button>`).join('')}</nav>` : ''}`;
    $('[data-menu]')?.addEventListener('click', () => { tap(MENU.length); menuOpen = !menuOpen; draw(); });
    vp.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
      tap(vp.querySelectorAll('[data-go]').length);
      screen = b.dataset.go;
      menuOpen = false;
      draw();
      check();
    }));
  };

  const tap = (onScreen) => { if (task) { taps += 1; scanned = Math.max(scanned, onScreen); } };
  const check = () => {
    if (!task || screen !== task[1]) return;
    out.innerHTML = `${task[0]}: <strong style="color:${taps > 1 && task[1] === 'Orders' ? BAD : OK};">${taps} ${taps === 1 ? 'tap' : 'taps'}</strong>, with up to <strong style="color:${scanned > 8 ? BAD : OK};">${scanned} choices</strong> on screen to scan.`;
    task = null;
  };
  vp.querySelectorAll('[data-task]').forEach((b) => b.addEventListener('click', () => {
    task = TASKS[+b.dataset.task];
    taps = 0;
    scanned = 0;
    screen = 'Home';
    menuOpen = false;
    draw();
    out.textContent = `Task: ${task[0].toLowerCase()}. Use the phone below.`;
  }));
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
