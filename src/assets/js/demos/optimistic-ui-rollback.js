import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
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
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-all style="${BTN}font-weight:600;">Check off all four quickly</button>
      <button type="button" data-unlock style="${BTN}">Priya finishes editing</button>
    </div>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;margin-top:10px;padding:8px 12px;border:1px solid var(--casebook-border);border-radius:10px;font-size:13px;color:var(--casebook-ink);">
      <div style="font-size:12px;font-weight:700;color:var(--casebook-ink-muted);padding-bottom:4px;">On screen</div>
      <div style="font-size:12px;font-weight:700;color:var(--casebook-ink-muted);padding-bottom:4px;text-align:right;">Server</div>
      <div data-list style="display:contents;"></div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Screen and server disagree</div><div data-dis style="font-size:18px;font-weight:700;">0</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Failures the user was told about</div><div data-told style="font-size:18px;font-weight:700;">0</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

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
        <label style="display:flex;align-items:flex-start;gap:8px;padding:6px 0;border-top:1px solid var(--casebook-border);${busy ? 'opacity:.6;' : ''}">
          <input type="checkbox" data-task="${t}" ${on ? 'checked' : ''} style="margin-top:3px;">
          <span><span style="${on ? 'text-decoration:line-through;' : ''}">${t}</span>${busy ? ' <span style="font-size:11.5px;color:var(--casebook-ink-muted);">Saving…</span>' : ''}${err ? `<br><span style="font-size:12px;color:${BAD};">Couldn't complete: ${err}.</span> <button type="button" data-retry="${t}" style="${BTN}padding:1px 8px;font-size:12px;">Try again</button>` : ''}</span>
        </label>
        <div style="padding:6px 0;border-top:1px solid var(--casebook-border);text-align:right;color:${server[t] ? OK : 'var(--casebook-ink-muted)'};">${server[t] ? '✓ done' : 'open'}</div>`;
    }).join('');
    if (keep) vp.querySelector(`[data-task="${keep}"]`)?.focus({ preventScroll: true });
    const dis = TASKS.filter((t) => !pending.has(t) && onScreen(t) !== server[t]).length;
    $('[data-dis]').textContent = dis;
    $('[data-dis]').style.color = dis ? BAD : OK;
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
