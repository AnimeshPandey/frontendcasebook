import { wireToggleDemo } from './_demo-utils.js';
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
    <div class="dk-flex dk-gap-6 dk-wrap">${TASKS.map(([l], i) => `<button class="dk-btn" type="button" data-task="${i}">${l}</button>`).join('')}</div>
    <div class="dk-m-8-auto-0 dk-max-w-280 dk-h-340 dk-flex dk-col dk-border-2-solid-border dk-r-18 dk-overflow-hidden dk-relative" data-phone></div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');

  const body = () => {
    if (screen === 'Account') {
      const all = fixed ? SETTINGS : [...SETTINGS.slice(0, 2), ...ADVANCED.slice(0, 7), 'Password', ...ADVANCED.slice(7), SETTINGS[3]];
      const list = all.map((s) => `<button type="button" data-go="${s}" style="${ITEM}">${s}</button>`).join('');
      return fixed ? `${list}<details class="dk-p-4-10 dk-fs-13"><summary class="dk-min-h-32 dk-pointer">Advanced settings (${ADVANCED.length})</summary>${ADVANCED.map((s) => `<div class="dk-p-4-0">${s}</div>`).join('')}</details>` : list;
    }
    return `<p class="dk-m-0 dk-p-12 dk-fs-13">${screen === 'Password' ? 'Change password: current, new, confirm.' : `${screen} screen.`}</p>`;
  };

  const draw = () => {
    $('[data-phone]').innerHTML = `
      <div class="dk-flex dk-items-center dk-gap-6 dk-p-6-8 dk-border-b">
        ${fixed ? '' : `<button class="dk-btn dk-min-w-40" type="button" data-menu aria-expanded="${menuOpen}" aria-label="Menu">☰</button>`}
        <strong class="dk-fs-13">${screen}</strong>
      </div>
      <div class="dk-flex-1 dk-overflow-auto">${body()}</div>
      ${fixed ? `<nav class="dk-grid dk-cols-repeat-4-1fr dk-border-t" aria-label="Main">${TABS.map((t) => `<button type="button" data-go="${t}" aria-current="${screen === t ? 'page' : 'false'}" style="${ITEM}border:0;text-align:center;font-size:12px;${screen === t ? 'font-weight:700;' : ''}">${t}</button>`).join('')}</nav>` : ''}
      ${menuOpen ? `<nav class="dk-absolute dk-inset-44-30pct-0-0 dk-overflow-auto dk-bg dk-border-r" aria-label="Menu">${MENU.map((m) => `<button type="button" data-go="${m}" style="${ITEM}">${m}</button>`).join('')}</nav>` : ''}`;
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
    out.innerHTML = `${task[0]}: <strong class="${taps > 1 && task[1] === 'Orders' ? 'dk-bad' : 'dk-ok'}">${taps} ${taps === 1 ? 'tap' : 'taps'}</strong>, with up to <strong class="${scanned > 8 ? 'dk-bad' : 'dk-ok'}">${scanned} choices</strong> on screen to scan.`;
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
