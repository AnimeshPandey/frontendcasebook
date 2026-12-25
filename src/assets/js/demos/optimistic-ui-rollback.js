import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TASKS = ['Write the changelog', 'Ship release notes', 'Update the status page', 'Tag the release'];
const LOCKED = 'Ship release notes';
const LATENCY = 900;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';
  const server = Object.fromEntries(TASKS.map((t) => [t, false]));
  const local = { ...server };
  const pending = new Map();
  const errors = new Map();
  let shown = 0;
  let locked = true;

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-all>Check off all four quickly</button>
      <button class="dk-btn" type="button" data-unlock>Priya finishes editing</button>
    </div>
    <div class="dk-grid dk-cols-main-auto dk-gap-0-12 dk-mt-10 dk-p-8-12 dk-border dk-r-10 dk-fs-13 dk-ink">
      <div class="dk-fs-12 dk-fw-700 dk-muted dk-p-b-4">On screen</div>
      <div class="dk-fs-12 dk-fw-700 dk-muted dk-p-b-4 dk-text-right">Server</div>
      <div class="dk-d-contents" data-list></div>
    </div>
    <div class="dk-grid dk-cols-140 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Screen and server disagree</div><div class="dk-fs-18 dk-fw-700" data-dis>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Failures the user was told about</div><div class="dk-fs-18 dk-fw-700" data-told>0</div></div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-status role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  const onScreen = (t) => (fixed ? (pending.has(t) ? pending.get(t) : server[t]) : local[t]);

  const render = () => {
    const a = document.activeElement;
    const keep = vp.contains(a) ? a.dataset.task || a.dataset.retry : null;
    $('[data-list]').innerHTML = TASKS.map((t) => {
      const on = onScreen(t);
      const busy = fixed && pending.has(t);
      const err = fixed && errors.get(t);
      return `
        <label class="dk-flex dk-items-flex-start dk-gap-8 dk-p-6-0 dk-border-t" style="${busy ? 'opacity:.6;' : ''};">
          <input class="dk-mt-3" type="checkbox" data-task="${t}" ${on ? 'checked' : ''}>
          <span><span style="${on ? 'text-decoration:line-through;' : ''}">${t}</span>${busy ? ' <span class="dk-fs-11-5 dk-muted">Saving…</span>' : ''}${err ? `<br><span class="dk-fs-12 dk-bad">Couldn't complete: ${err}.</span> <button type="button" data-retry="${t}" style="${BTN}padding:1px 8px;font-size:12px;">Try again</button>` : ''}</span>
        </label>
        <div class="dk-p-6-0 dk-border-t dk-text-right ${server[t] ? 'dk-ok' : 'dk-muted'}" data-no-mark>${server[t] ? '✓ done' : 'open'}</div>`;
    }).join('');
    if (keep) vp.querySelector(`[data-task="${keep}"]`)?.focus({ preventScroll: true });
    const dis = TASKS.filter((t) => !pending.has(t) && onScreen(t) !== server[t]).length;
    $('[data-dis]').textContent = dis;
    $('[data-dis]').style.color = dis ? BAD : OK; $('[data-dis]').dataset.mark = dis ? 'bad' : 'ok';
    $('[data-told]').textContent = shown;
  };

  const save = (t, done) => new Promise((resolve, reject) => later(() => {
    if (t === LOCKED && locked) reject(new Error('locked by Priya while she edits it'));
    else { server[t] = done; resolve(); }
  }, LATENCY));

  const toggle = async (t, done) => {
    errors.delete(t);
    if (fixed) pending.set(t, done); else local[t] = done;
    render();
    try {
      await save(t, done);
    } catch (err) {
      if (ac.signal.aborted) return;
      if (fixed) {
        errors.set(t, err.message);
        shown++;
        $('[data-status]').textContent = `Couldn't complete "${t}": ${err.message}.`;
      }
    }
    if (ac.signal.aborted) return;
    pending.delete(t);
    render();
  };

  vp.addEventListener('change', (e) => {
    const box = e.target.closest('[data-task]');
    if (box) toggle(box.dataset.task, box.checked);
  }, { signal: ac.signal });
  vp.addEventListener('click', (e) => {
    const r = e.target.closest('[data-retry]');
    if (r) toggle(r.dataset.retry, true);
  }, { signal: ac.signal });
  $('[data-all]').addEventListener('click', () => {
    TASKS.forEach((t, i) => later(() => { if (!onScreen(t)) toggle(t, true); }, i * 200));
  }, { signal: ac.signal });
  $('[data-unlock]').addEventListener('click', (e) => {
    locked = false;
    e.currentTarget.disabled = true;
    $('[data-status]').textContent = `"${LOCKED}" is no longer locked.`;
  }, { signal: ac.signal });
  render();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
