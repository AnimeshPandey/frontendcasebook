import { wireToggleDemo, PRM } from './_demo-utils.js';

const TOAST_MS = 8000;
const FILES = [
  { id: 'hero', name: 'Homepage hero', draft: true },
  { id: 'q3', name: 'Q3 report', draft: false },
  { id: 'pricing', name: 'Pricing copy', draft: true },
  { id: 'photo', name: 'Team photo', draft: false },
  { id: 'logo', name: 'Old logo', draft: true },
];
const BTN = 'padding:5px 10px;border-radius:6px;font-size:12.5px;cursor:pointer;font-family:inherit;';
const GHOST = BTN + 'background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DANGER = BTN + 'background:var(--casebook-critical);color:var(--on-state);border:1px solid var(--casebook-critical);';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  let timer = null;
  const ac = new AbortController();
  teardown = () => { clearInterval(timer); ac.abort(); };

  const items = FILES.map((f, i) => ({ ...f, index: i, deletedAt: null, gone: false }));
  let clicks = 0;
  let confirming = null;
  let toast = null;

  vp.innerHTML = `
    <p class="dk-m-b8 dk-fs-12-5 dk-mono dk-muted" id="cbk-uda-stats"></p>
    <ul class="dk-list-none dk-m-0 dk-p-0 dk-border dk-r-10 dk-overflow-hidden" id="cbk-uda-list"></ul>
    <div class="dk-mt-10 dk-min-h-44" id="cbk-uda-status" role="status"></div>
    <div id="cbk-uda-trash"></div>`;

  const list = vp.querySelector('#cbk-uda-list');
  const stats = vp.querySelector('#cbk-uda-stats');
  const status = vp.querySelector('#cbk-uda-status');
  const trash = vp.querySelector('#cbk-uda-trash');

  const renderStats = () => {
    const deleted = items.filter((i) => i.deletedAt || i.gone).length;
    stats.textContent = `clicks spent deleting ${clicks} · deleted ${deleted}`;
  };

  const renderList = () => {
    list.innerHTML = items.filter((i) => !i.deletedAt && !i.gone).map((i) => `
      <li class="dk-flex dk-items-center dk-gap-8 dk-p-9-12 dk-border-b dk-fs-13-5 dk-ink" data-id="${i.id}">
        <span class="dk-flex-1">${i.name}${i.draft ? ' <span class="dk-fs-11 dk-p-1-6 dk-r-99 dk-bg-surface-2 dk-muted">draft</span>' : ''}</span>
        ${confirming === i.id
          ? `<span class="dk-fs-12 dk-muted">Are you sure?</span>
             <button type="button" data-act="cancel" style="${GHOST}">Cancel</button>
             <button type="button" data-act="yes" data-id="${i.id}" style="${DANGER}">Yes</button>`
          : `<button type="button" data-act="delete" data-id="${i.id}" aria-label="Delete ${i.name}" style="${GHOST}">Delete</button>`}
      </li>`).join('') || '<li class="dk-p-12 dk-fs-13 dk-faint">No files left.</li>';
    renderStats();
  };

  const renderTrash = () => {
    const del = items.filter((i) => i.deletedAt && !toast?.ids.includes(i.id));
    trash.innerHTML = mode === 'fixed' && del.length ? `
      <details class="dk-mt-8 dk-fs-13 dk-muted">
        <summary class="dk-pointer">Recently deleted (${del.length})</summary>
        <ul class="dk-list-none dk-m-t6 dk-p-0">${del.map((i) => `
          <li class="dk-flex dk-between dk-items-center dk-p-4-0">${i.name}
            <button type="button" data-act="restore" data-id="${i.id}" style="${GHOST}">Restore</button></li>`).join('')}</ul>
      </details>` : '';
  };

  const restore = (ids) => {
    ids.forEach((id) => { items.find((i) => i.id === id).deletedAt = null; });
    renderList();
    renderTrash();
    list.querySelector(`[data-id="${ids[0]}"] button`)?.focus();
  };

  const closeToast = () => {
    clearInterval(timer);
    toast = null;
    status.innerHTML = '';
    renderTrash();
  };

  const showToast = (item) => {
    clearInterval(timer);
    toast = { ids: [item.id], left: TOAST_MS, paused: false };
    status.innerHTML = `
      <div class="dk-flex dk-items-center dk-gap-10 dk-p-10-12 dk-r-10 dk-bg-ink dk-c-bg dk-fs-13 dk-relative dk-overflow-hidden" id="cbk-uda-toast">
        <span class="dk-flex-1">Deleted "${item.name}".</span>
        <button type="button" data-act="undo" style="${BTN}background:transparent;color:var(--casebook-bg);border:1px solid currentColor;font-weight:600;">Undo</button>
        <span class="dk-absolute dk-left-0 dk-bottom-0 dk-h-3 dk-w-full dk-bg-accent" id="cbk-uda-bar"></span>
      </div>`;
    const el = status.firstElementChild;
    const bar = el.querySelector('#cbk-uda-bar');
    const pause = (p) => () => { if (toast) toast.paused = p; };
    el.addEventListener('pointerenter', pause(true));
    el.addEventListener('pointerleave', pause(false));
    el.addEventListener('focusin', pause(true));
    el.addEventListener('focusout', pause(false));
    timer = setInterval(() => {
      if (!toast || toast.paused) return;
      toast.left -= 100;
      if (!PRM) bar.style.width = `${(toast.left / TOAST_MS) * 100}%`;
      if (toast.left <= 0) closeToast();
    }, 100);
  };

  vp.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const item = items.find((i) => i.id === btn.dataset.id);
    const act = btn.dataset.act;
    if (act === 'delete' && mode === 'broken') {
      clicks++;
      confirming = item.id;
      renderList();
      list.querySelector('[data-act="yes"]').focus();
    } else if (act === 'cancel') {
      confirming = null;
      renderList();
    } else if (act === 'yes') {
      clicks++;
      confirming = null;
      item.gone = true;
      renderList();
      status.innerHTML = item.draft
        ? `<p class="dk-m-0 dk-fs-13 dk-muted">"${item.name}" deleted permanently.</p>`
        : `<p class="dk-m-0 dk-fs-13 dk-bad dk-fw-600">"${item.name}" is gone. There is no undo and no trash.</p>`;
    } else if (act === 'delete') {
      clicks++;
      item.deletedAt = Date.now();
      if (toast) closeToast();
      renderList();
      showToast(item);
      renderTrash();
    } else if (act === 'undo' && toast) {
      const ids = toast.ids;
      closeToast();
      restore(ids);
    } else if (act === 'restore') {
      restore([item.id]);
    }
  }, { signal: ac.signal });

  renderList();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
