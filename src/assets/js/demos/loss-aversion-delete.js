import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
// ponytail: fixed dark red so white text holds 4.5:1 in dark themes too
const RED = `${BTN}background:var(--check-wrong);color:var(--white);border-color:var(--check-wrong);`;
const PROJECTS = [
  { name: 'Q4 launch', tasks: 48, files: 12, people: 6 },
  { name: 'Q4 launch (copy)', tasks: 0, files: 0, people: 1 },
  { name: 'Brand refresh', tasks: 23, files: 31, people: 4 },
  { name: 'Hiring plan', tasks: 9, files: 2, people: 3 },
];
const TARGET = 'Q4 launch (copy)';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  let live = [];
  let trash = [];
  let lost = 0;
  let opener = null;

  vp.innerHTML = `
    <p class="dk-m-b8 dk-fs-13 dk-ink"><strong>Your task:</strong> delete the empty copy, "${TARGET}".</p>
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-slip>Simulate a slip: Delete on the row above</button>
      <button class="dk-btn" type="button" data-reset>Reset</button>
    </div>
    <div class="dk-relative dk-mt-10 dk-min-h-290 dk-border dk-r-10 dk-overflow-hidden dk-bg" data-app>
      <div class="dk-p-8-12 dk-border-b dk-fs-13 dk-fw-700 dk-ink">Projects</div>
      <ul class="dk-list-none dk-m-0 dk-p-0-12" data-list></ul>
      <div class="dk-p-0-12" data-trash></div>
      <p class="dk-m-0 dk-p-8-12 dk-fs-12-5 dk-ink" data-status tabindex="-1" role="status"></p>
      <div data-overlay hidden style="position:absolute;inset:0;background:rgba(20,16,14,.42);display:none;place-items:center;padding:12px;"></div>
    </div>
    <div class="dk-grid dk-cols-140 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Dialog names the project</div><div class="dk-fs-16 dk-fw-700 ${fixed ? 'dk-ok' : 'dk-bad'}">${fixed ? 'Yes, and what it holds' : 'No, "this item"'}</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Focused when it opens</div><div class="dk-fs-16 dk-fw-700 ${fixed ? 'dk-ok' : 'dk-bad'}">${fixed ? 'Keep project' : 'OK, which deletes'}</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Tasks gone for good</div><div class="dk-fs-16 dk-fw-700" data-lost>0</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const overlay = $('[data-overlay]');
  const status = $('[data-status]');
  const meta = (p) => (p.tasks ? `${p.tasks} tasks, ${p.files} files, ${p.people} people` : 'Empty, only you');

  const render = () => {
    list.innerHTML = live.map((p) => `<li class="dk-flex dk-between dk-items-center dk-gap-8 dk-p-8-0 dk-border-b dk-fs-13 dk-ink"><span><strong>${p.name}</strong><br><span class="dk-fs-12 dk-muted">${meta(p)}</span></span><button type="button" data-del="${p.name}" aria-label="Delete ${p.name}" style="${BTN}padding:4px 10px;font-size:12px;">Delete</button></li>`).join('');
    $('[data-trash]').innerHTML = trash.length ? `<p class="dk-m-10-0-4 dk-fs-12 dk-fw-700 dk-muted">Recently deleted, kept for 30 days</p>` + trash.map((p) => `<div class="dk-flex dk-between dk-items-center dk-gap-8 dk-fs-12-5 dk-muted dk-p-3-0">${p.name}<button type="button" data-restore="${p.name}" style="${BTN}padding:3px 9px;font-size:12px;">Restore</button></div>`).join('') : '';
    $('[data-lost]').textContent = lost ? `${lost}, no way back` : '0';
    $('[data-lost]').style.color = lost ? BAD : OK; $('[data-lost]').dataset.mark = lost ? 'bad' : 'ok';
  };

  const show = (on) => { overlay.hidden = !on; overlay.style.display = on ? 'grid' : 'none'; };
  const close = () => {
    show(false);
    overlay.innerHTML = '';
    if (opener?.isConnected) opener.focus();
    else status.focus();
  };

  const remove = (p) => {
    live = live.filter((x) => x !== p);
    if (fixed) {
      trash.push(p);
      status.innerHTML = `Deleted "${p.name}". <button type="button" data-restore="${p.name}" style="${BTN}padding:2px 8px;font-size:12px;">Undo</button>`;
    } else {
      lost += p.tasks;
      status.textContent = 'Item deleted.';
    }
    if (p.name === TARGET && live.some((x) => x.name === 'Q4 launch')) status.insertAdjacentHTML('beforeend', ' <span class="dk-c-ok">Task done.</span>');
    render();
  };

  const ask = (p, from) => {
    opener = from;
    show(true);
    overlay.innerHTML = fixed
      ? `<div role="alertdialog" aria-modal="true" aria-labelledby="ld-t" aria-describedby="ld-d" style="width:min(340px,100%);padding:14px;border-radius:10px;background:var(--casebook-bg);color:var(--casebook-ink);box-shadow:0 10px 30px rgba(0,0,0,.25);">
          <h3 class="dk-m-b6 dk-fs-15" id="ld-t">Delete "${p.name}"?</h3>
          <p class="dk-m-b12 dk-fs-13 dk-lh-1-45" id="ld-d">${p.tasks ? `This deletes <strong>${p.tasks} tasks and ${p.files} files</strong> that ${p.people} people are working on.` : 'It has no tasks or files.'} You can restore it from Recently deleted for 30 days.</p>
          <div class="dk-flex dk-wrap dk-gap-8 dk-justify-end"><button class="dk-btn" type="button" data-no>Keep project</button><button type="button" data-yes style="${RED}">Delete project</button></div>
        </div>`
      : `<div role="alertdialog" aria-modal="true" aria-labelledby="ld-t" aria-describedby="ld-d" style="width:min(340px,100%);padding:14px;border-radius:10px;background:var(--casebook-bg);color:var(--casebook-ink);box-shadow:0 10px 30px rgba(0,0,0,.25);">
          <h3 class="dk-m-b6 dk-fs-15" id="ld-t">Are you sure?</h3>
          <p class="dk-m-b12 dk-fs-13 dk-lh-1-45" id="ld-d">Are you sure you want to delete this item? This action cannot be undone.</p>
          <div class="dk-flex dk-wrap dk-gap-8 dk-justify-end"><button class="dk-btn" type="button" data-no>Cancel</button><button type="button" data-yes style="${BTN}background:var(--casebook-accent);color:var(--casebook-accent-contrast);border-color:var(--casebook-accent);">OK</button></div>
        </div>`;
    const yes = overlay.querySelector('[data-yes]');
    const no = overlay.querySelector('[data-no]');
    yes.addEventListener('click', () => { remove(p); close(); });
    no.addEventListener('click', () => { status.textContent = `Kept "${p.name}".`; close(); });
    overlay.firstElementChild.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); no.click(); }
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
    });
    (fixed ? no : yes).focus();
  };

  const reset = () => {
    live = PROJECTS.map((p) => ({ ...p }));
    trash = [];
    lost = 0;
    status.textContent = '';
    show(false);
    render();
  };

  vp.addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) ask(live.find((p) => p.name === del.dataset.del), del);
    const res = e.target.closest('[data-restore]');
    if (res) {
      const p = trash.find((x) => x.name === res.dataset.restore);
      if (!p) return;
      trash = trash.filter((x) => x !== p);
      live.splice(PROJECTS.findIndex((x) => x.name === p.name), 0, p);
      status.textContent = `Restored "${p.name}"${p.tasks ? ` with all ${p.tasks} tasks` : ''}.`;
      render();
      status.focus();
    }
  }, { signal: ac.signal });
  $('[data-slip]').addEventListener('click', (e) => {
    if (!overlay.hidden) return;
    const p = live.find((x) => x.name === 'Q4 launch');
    if (p) ask(p, e.currentTarget);
    else status.textContent = '"Q4 launch" is already gone. Press Reset to try again.';
  }, { signal: ac.signal });
  $('[data-reset]').addEventListener('click', reset, { signal: ac.signal });
  reset();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
