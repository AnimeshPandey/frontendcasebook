import { wireToggleDemo } from './_demo-utils.js';

const ITEMS = [
  'Open project settings',
  'Invite teammate',
  'Create new dashboard',
  'Toggle dark mode',
  'Go to billing',
  'Export data as CSV',
];

function renderBroken(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ Filters on type. Arrow keys, Enter, and Escape do nothing: only clicking works.</p>
      <input class="dk-w-full dk-border-box dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-mb-8" type="text" id="cpk-broken-input" placeholder="Type to filter…">
      <ul class="dk-list-none dk-m-0 dk-p-0 dk-max-h-150 dk-overflow-y-auto" id="cpk-broken-list" tabindex="0" aria-label="Results"></ul>
      <p class="dk-fs-11 dk-faint dk-m-t8 dk-min-h-16" id="cpk-broken-status"></p>
    </div>`;

  const input = vp.querySelector('#cpk-broken-input');
  const list = vp.querySelector('#cpk-broken-list');
  const status = vp.querySelector('#cpk-broken-status');

  function render(filter) {
    const matches = ITEMS.filter((i) => i.toLowerCase().includes(filter.toLowerCase()));
    list.innerHTML = matches.map((m) =>
      `<li class="dk-p-7-9 dk-fs-12-5 dk-ink dk-r-5 dk-pointer" data-item>${m}</li>`
    ).join('') || '<li class="dk-p-7-9 dk-fs-12 dk-faint">No matches</li>';
    list.querySelectorAll('[data-item]').forEach((li) => {
      li.addEventListener('click', () => { status.textContent = `Selected via click: "${li.textContent}"`; });
      li.addEventListener('mouseenter', () => { li.style.background = 'var(--casebook-surface-2)'; });
      li.addEventListener('mouseleave', () => { li.style.background = 'transparent'; });
    });
  }

  input.addEventListener('input', () => render(input.value));
  input.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) {
      status.textContent = `"${e.key}" pressed: nothing happens. Only clicking selects a result.`;
    }
  });

  render('');
}

function renderFixed(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ Type to filter, ↑↓ to move, Enter to select, Esc to close and restore focus. Tab stays trapped inside.</p>
      <button type="button" id="cpk-fixed-trigger" style="padding:7px 14px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;min-height:36px;">⌘K Open palette</button>
      <div class="dk-mt-10 dk-border dk-r-8 dk-bg dk-p-10" id="cpk-fixed-panel" role="dialog" aria-modal="true" aria-label="Command palette" hidden>
        <input class="dk-w-full dk-border-box dk-p-8-10 dk-r-6 dk-border dk-bg-surface-2 dk-ink dk-fs-13 dk-mb-8" type="text" id="cpk-fixed-input" role="combobox" aria-expanded="true" aria-controls="cpk-fixed-list" aria-autocomplete="list" placeholder="Type a command…">
        <ul class="dk-list-none dk-m-0 dk-p-0 dk-max-h-150 dk-overflow-y-auto" id="cpk-fixed-list" role="listbox"></ul>
      </div>
      <p class="dk-fs-11 dk-faint dk-m-t8 dk-min-h-16" id="cpk-fixed-status"></p>
    </div>`;

  const trigger = vp.querySelector('#cpk-fixed-trigger');
  const panel = vp.querySelector('#cpk-fixed-panel');
  const input = vp.querySelector('#cpk-fixed-input');
  const list = vp.querySelector('#cpk-fixed-list');
  const status = vp.querySelector('#cpk-fixed-status');

  let matches = ITEMS.slice();
  let activeIndex = 0;
  let lastFocused = null;

  function renderList() {
    list.innerHTML = matches.map((m, i) =>
      `<li class="dk-p-7-9 dk-fs-12-5 dk-ink dk-r-5 ${i === activeIndex ? 'dk-bg-surface-2' : 'dk-bg-transparent'}" id="cpk-opt-${i}" role="option" aria-selected="${i === activeIndex}">${m}</li>`
    ).join('') || '<li class="dk-p-7-9 dk-fs-12 dk-faint">No matches</li>';
    if (matches.length) input.setAttribute('aria-activedescendant', `cpk-opt-${activeIndex}`);
    else input.removeAttribute('aria-activedescendant');
  }

  function open() {
    lastFocused = document.activeElement;
    panel.hidden = false;
    matches = ITEMS.slice();
    activeIndex = 0;
    input.value = '';
    renderList();
    input.focus();
    status.textContent = '';
  }

  function close(reason) {
    panel.hidden = true;
    status.textContent = reason ? `${reason}: focus restored to trigger.` : '';
    (lastFocused || trigger).focus();
  }

  trigger.addEventListener('click', open);

  input.addEventListener('input', () => {
    matches = ITEMS.filter((i) => i.toLowerCase().includes(input.value.toLowerCase()));
    activeIndex = 0;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (matches.length) activeIndex = (activeIndex + 1) % matches.length;
      renderList();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (matches.length) activeIndex = (activeIndex - 1 + matches.length) % matches.length;
      renderList();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (matches[activeIndex]) close(`Selected "${matches[activeIndex]}" via Enter`);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close('Closed via Escape');
    } else if (e.key === 'Tab') {
      // Focus trap: the palette only has one focusable element (the input),
      // so Tab and Shift+Tab both just keep focus on it rather than
      // escaping into the page behind the palette.
      e.preventDefault();
      input.focus();
    }
  });

  panel.hidden = true;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
