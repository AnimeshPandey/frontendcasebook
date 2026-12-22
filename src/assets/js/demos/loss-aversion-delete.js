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
    <p style="margin:0 0 8px;font-size:13px;color:var(--casebook-ink);"><strong>Your task:</strong> delete the empty copy, "${TARGET}".</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button class="dk-btn" type="button" data-slip>Simulate a slip: Delete on the row above</button>
      <button class="dk-btn" type="button" data-reset>Reset</button>
    </div>
    <div data-app style="position:relative;margin-top:10px;min-height:290px;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;background:var(--casebook-bg);">
      <div style="padding:8px 12px;border-bottom:1px solid var(--casebook-border);font-size:13px;font-weight:700;color:var(--casebook-ink);">Projects</div>
      <ul data-list style="list-style:none;margin:0;padding:0 12px;"></ul>
      <div data-trash style="padding:0 12px;"></div>
      <p data-status tabindex="-1" role="status" style="margin:0;padding:8px 12px;font-size:12.5px;color:var(--casebook-ink);"></p>
      <div data-overlay hidden style="position:absolute;inset:0;background:rgba(20,16,14,.42);display:none;place-items:center;padding:12px;"></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Dialog names the project</div><div style="font-size:16px;font-weight:700;color:${fixed ? OK : BAD};">${fixed ? 'Yes, and what it holds' : 'No, "this item"'}</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Focused when it opens</div><div style="font-size:16px;font-weight:700;color:${fixed ? OK : BAD};">${fixed ? 'Keep project' : 'OK, which deletes'}</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Tasks gone for good</div><div data-lost style="font-size:16px;font-weight:700;">0</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const list = $('[data-list]');
  const overlay = $('[data-overlay]');
  const status = $('[data-status]');
  const meta = (p) => (p.tasks ? `${p.tasks} tasks, ${p.files} files, ${p.people} people` : 'Empty, only you');

  const render = () => {
    list.innerHTML = live.map((p) => `<li style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--casebook-border);font-size:13px;color:var(--casebook-ink);"><span><strong>${p.name}</strong><br><span style="font-size:12px;color:var(--casebook-ink-muted);">${meta(p)}</span></span><button type="button" data-del="${p.name}" aria-label="Delete ${p.name}" style="${BTN}padding:4px 10px;font-size:12px;">Delete</button></li>`).join('');
    $('[data-trash]').innerHTML = trash.length ? `<p style="margin:10px 0 4px;font-size:12px;font-weight:700;color:var(--casebook-ink-muted);">Recently deleted, kept for 30 days</p>` + trash.map((p) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:12.5px;color:var(--casebook-ink-muted);padding:3px 0;">${p.name}<button type="button" data-restore="${p.name}" style="${BTN}padding:3px 9px;font-size:12px;">Restore</button></div>`).join('') : '';
    $('[data-lost]').textContent = lost ? `${lost}, no way back` : '0';
    $('[data-lost]').style.color = lost ? BAD : OK;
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
    if (p.name === TARGET && live.some((x) => x.name === 'Q4 launch')) status.insertAdjacentHTML('beforeend', ' <span style="color:' + OK + ';">Task done.</span>');
    render();
  };

  const ask = (p, from) => {
    opener = from;
    show(true);
    overlay.innerHTML = fixed
      ? `<div role="alertdialog" aria-modal="true" aria-labelledby="ld-t" aria-describedby="ld-d" style="width:min(340px,100%);padding:14px;border-radius:10px;background:var(--casebook-bg);color:var(--casebook-ink);box-shadow:0 10px 30px rgba(0,0,0,.25);">
          <h3 id="ld-t" style="margin:0 0 6px;font-size:15px;">Delete "${p.name}"?</h3>
          <p id="ld-d" style="margin:0 0 12px;font-size:13px;line-height:1.45;">${p.tasks ? `This deletes <strong>${p.tasks} tasks and ${p.files} files</strong> that ${p.people} people are working on.` : 'It has no tasks or files.'} You can restore it from Recently deleted for 30 days.</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;"><button class="dk-btn" type="button" data-no>Keep project</button><button type="button" data-yes style="${RED}">Delete project</button></div>
        </div>`
      : `<div role="alertdialog" aria-modal="true" aria-labelledby="ld-t" aria-describedby="ld-d" style="width:min(340px,100%);padding:14px;border-radius:10px;background:var(--casebook-bg);color:var(--casebook-ink);box-shadow:0 10px 30px rgba(0,0,0,.25);">
          <h3 id="ld-t" style="margin:0 0 6px;font-size:15px;">Are you sure?</h3>
          <p id="ld-d" style="margin:0 0 12px;font-size:13px;line-height:1.45;">Are you sure you want to delete this item? This action cannot be undone.</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;"><button class="dk-btn" type="button" data-no>Cancel</button><button type="button" data-yes style="${BTN}background:var(--casebook-accent);color:var(--casebook-accent-contrast);border-color:var(--casebook-accent);">OK</button></div>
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
