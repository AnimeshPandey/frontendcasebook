import { wireToggleDemo } from './_demo-utils.js';

const N = 12;
const FAIL = 8;
const GAP = 150;
const LIFE = 4000;
const MAX = 3;
const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TOAST = 'padding:9px 11px;border-radius:8px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);font-size:12.5px;line-height:1.35;box-shadow:0 4px 14px rgba(0,0,0,.18);';
const SR = 'position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const fixed = mode === 'fixed';
  const stats = { peak: 0, covered: false, said: 0, errSeen: null };
  let batch = 0;

  vp.innerHTML = `
    <button class="dk-btn" type="button" data-upload>Upload 12 photos</button>
    <div data-app style="position:relative;display:flex;flex-direction:column;height:19rem;margin-top:10px;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;background:var(--casebook-bg);">
      <div style="padding:8px 12px;border-bottom:1px solid var(--casebook-border);font-size:13px;font-weight:700;color:var(--casebook-ink);">Project photos</div>
      <div style="position:relative;flex:1;min-height:0;display:flex;flex-direction:column;">
        <ul data-files tabindex="0" aria-label="Uploaded photos" style="flex:1;min-height:0;overflow:auto;list-style:none;margin:0;padding:4px 12px;font-size:12.5px;color:var(--casebook-ink);columns:2 110px;column-gap:16px;"></ul>
        ${fixed ? `<div data-region role="group" aria-label="Notifications" style="position:absolute;right:10px;bottom:8px;width:min(250px, calc(100% - 20px));display:flex;flex-direction:column-reverse;gap:6px;z-index:2;"></div>` : ''}
      </div>
      <div style="flex-shrink:0;min-height:48px;box-sizing:border-box;display:flex;justify-content:flex-end;align-items:center;padding:6px 12px;border-top:1px solid var(--casebook-border);background:var(--casebook-bg);">
        <button type="button" data-save style="${BTN}background:var(--casebook-accent);color:var(--casebook-accent-contrast);border-color:var(--casebook-accent);">Save changes</button>
      </div>
      ${fixed ? '' : `<div data-region role="group" aria-label="Notifications" style="position:absolute;right:10px;bottom:8px;width:min(250px, calc(100% - 20px));display:flex;flex-direction:column-reverse;gap:6px;z-index:2;"></div>`}
    </div>
    <div data-live aria-live="polite" style="${SR}"></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Most toasts on screen at once</div><div data-peak style="font-size:18px;font-weight:700;">0</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Save button covered</div><div data-covered style="font-size:18px;font-weight:700;">-</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Live region updates (screen reader)</div><div data-said style="font-size:18px;font-weight:700;">0</div></div>
      <div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">Failure still visible 6 s later</div><div data-err style="font-size:18px;font-weight:700;">-</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const region = $('[data-region]');
  const files = $('[data-files]');
  const save = $('[data-save]');
  const toasts = [];
  let paused = false;

  const metrics = () => {
    $('[data-peak]').textContent = stats.peak;
    $('[data-peak]').style.color = stats.peak > MAX ? BAD : OK;
    $('[data-said]').textContent = stats.said;
    $('[data-said]').style.color = stats.said > 3 ? BAD : OK;
    if (stats.peak) {
      $('[data-covered]').textContent = stats.covered ? 'Yes' : 'No';
      $('[data-covered]').style.color = stats.covered ? BAD : OK;
    }
    if (stats.errSeen !== null) {
      $('[data-err]').textContent = stats.errSeen ? 'Yes' : 'No, it disappeared';
      $('[data-err]').style.color = stats.errSeen ? OK : BAD;
    }
  };
  const say = (text) => {
    stats.said++;
    $('[data-live]').textContent = text;
  };
  const checkCover = () => {
    const r = save.getBoundingClientRect();
    const over = [...region.children].some((t) => {
      const q = t.getBoundingClientRect();
      return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top;
    });
    if (over) stats.covered = true;
  };
  const render = () => {
    const shown = fixed ? toasts.slice(-MAX) : toasts;
    region.replaceChildren(...shown.map((t) => t.el));
    if (fixed && toasts.length > MAX) {
      const more = document.createElement('div');
      more.style.cssText = 'align-self:flex-end;font-size:11.5px;color:var(--casebook-ink-muted);';
      more.textContent = `+${toasts.length - MAX} more`;
      region.append(more);
    }
    stats.peak = Math.max(stats.peak, shown.length);
    checkCover();
    metrics();
  };
  const remove = (t) => {
    const i = toasts.indexOf(t);
    if (i >= 0) toasts.splice(i, 1);
    render();
  };
  const arm = (t, ms = LIFE) => {
    t.left = ms;
    t.start = performance.now();
    if (!paused) t.timer = later(() => remove(t), ms);
  };
  const toast = (text, error = false) => {
    const el = document.createElement('div');
    el.style.cssText = TOAST + (error ? `border-left:4px solid ${BAD};` : '');
    el.textContent = text;
    const t = { el };
    toasts.push(t);
    render();
    return t;
  };
  const row = (name, err) => {
    files.insertAdjacentHTML(err ? 'afterbegin' : 'beforeend', `<li style="padding:3px 0;break-inside:avoid;${err ? `color:${BAD};` : ''}">${err ? '✗' : '✓'} ${name}${err ? ': too large, max 10 MB' : ''}</li>`);
  };

  const upload = () => {
    batch++;
    const tag = batch > 1 ? `b${batch}-` : '';
    let done = 0;
    let progress = null;
    for (let i = 0; i < N; i++) {
      later(() => {
        const name = `${tag}photo-${i + 1}.jpg`;
        const failed = i === FAIL;
        if (!fixed) {
          const t = toast(failed ? `${name} failed: file is too large` : `${name} uploaded`, failed);
          say(t.el.textContent);
          arm(t);
          if (!failed) row(name, false);
          if (failed) later(() => { stats.errSeen = toasts.includes(t); metrics(); }, 6000);
          return;
        }
        row(name, failed);
        if (failed) later(() => { stats.errSeen = files.textContent.includes(`${name}: too large`); metrics(); }, 6000);
        else done++;
        if (!progress) progress = toast('');
        progress.el.textContent = `Uploading ${i + 1} of ${N}…`;
        if (i === N - 1) {
          const failures = N - done;
          progress.el.textContent = `${done} of ${N} photos uploaded.${failures ? ` ${failures} failed, see the list.` : ''}`;
          if (failures) progress.el.style.borderLeft = `4px solid ${BAD}`;
          say(progress.el.textContent);
          arm(progress);
        }
        render();
      }, i * GAP);
    }
  };

  $('[data-upload]').addEventListener('click', upload, { signal: ac.signal });
  if (fixed) {
    const pause = () => {
      if (paused) return;
      paused = true;
      toasts.forEach((t) => { if (t.timer) { clearTimeout(t.timer); timers.delete(t.timer); t.timer = 0; t.left -= performance.now() - t.start; } });
    };
    const resume = () => {
      if (!paused) return;
      paused = false;
      toasts.forEach((t) => { if (t.left !== undefined && !t.timer) arm(t, Math.max(t.left, 1000)); });
    };
    region.addEventListener('pointerenter', pause, { signal: ac.signal });
    region.addEventListener('pointerleave', resume, { signal: ac.signal });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
