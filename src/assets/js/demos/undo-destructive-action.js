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
    <p id="cbk-uda-stats" style="margin:0 0 8px;font-size:12.5px;font-family:var(--casebook-mono,monospace);color:var(--casebook-ink-muted);"></p>
    <ul id="cbk-uda-list" style="list-style:none;margin:0;padding:0;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;"></ul>
    <div id="cbk-uda-status" role="status" style="margin-top:10px;min-height:44px;"></div>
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
      <li data-id="${i.id}" style="display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid var(--casebook-border);font-size:13.5px;color:var(--casebook-ink);">
        <span style="flex:1;">${i.name}${i.draft ? ' <span style="font-size:11px;padding:1px 6px;border-radius:99px;background:var(--casebook-surface-2);color:var(--casebook-ink-muted);">draft</span>' : ''}</span>
        ${confirming === i.id
          ? `<span style="font-size:12px;color:var(--casebook-ink-muted);">Are you sure?</span>
             <button type="button" data-act="cancel" style="${GHOST}">Cancel</button>
             <button type="button" data-act="yes" data-id="${i.id}" style="${DANGER}">Yes</button>`
          : `<button type="button" data-act="delete" data-id="${i.id}" aria-label="Delete ${i.name}" style="${GHOST}">Delete</button>`}
      </li>`).join('') || '<li style="padding:12px;font-size:13px;color:var(--casebook-ink-faint);">No files left.</li>';
    renderStats();
  };

  const renderTrash = () => {
    const del = items.filter((i) => i.deletedAt && !toast?.ids.includes(i.id));
    trash.innerHTML = mode === 'fixed' && del.length ? `
      <details style="margin-top:8px;font-size:13px;color:var(--casebook-ink-muted);">
        <summary style="cursor:pointer;">Recently deleted (${del.length})</summary>
        <ul style="list-style:none;margin:6px 0 0;padding:0;">${del.map((i) => `
          <li style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;">${i.name}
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
      <div id="cbk-uda-toast" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;background:var(--casebook-ink);color:var(--casebook-bg);font-size:13px;position:relative;overflow:hidden;">
        <span style="flex:1;">Deleted "${item.name}".</span>
        <button type="button" data-act="undo" style="${BTN}background:transparent;color:var(--casebook-bg);border:1px solid currentColor;font-weight:600;">Undo</button>
        <span id="cbk-uda-bar" style="position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--casebook-accent);"></span>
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
        ? `<p style="margin:0;font-size:13px;color:var(--casebook-ink-muted);">"${item.name}" deleted permanently.</p>`
        : `<p style="margin:0;font-size:13px;color:var(--casebook-critical);font-weight:600;">"${item.name}" is gone. There is no undo and no trash.</p>`;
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
