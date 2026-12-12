import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  let ro = null;
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); ro?.disconnect(); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  const fixed = mode === 'fixed';
  let callbacks = 0;
  let errors = 0;
  let saved = '-';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:13px;color:var(--casebook-ink);">
      <button type="button" data-reload style="${BTN}font-weight:600;">Reload the app</button>
      <label style="display:flex;gap:6px;align-items:center;">Drag the sidebar to <input type="range" data-w min="110" max="200" step="10" value="170" style="width:110px;"> <output data-wout>170 px</output></label>
      ${fixed ? '' : '<label style="display:flex;gap:6px;align-items:center;"><input type="checkbox" data-raf> Silence the error with requestAnimationFrame</label>'}
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;">Observer callback: ${fixed ? '<code>saveWidth(entry.borderBoxSize[0].inlineSize)</code>, read only' : '<code>sidebar.style.width = entry.contentRect.width + "px"</code>, then save it'}</p>
    <div style="display:flex;height:150px;margin-top:8px;border:1px solid var(--casebook-border);border-radius:10px;overflow:hidden;font-size:12.5px;color:var(--casebook-ink);">
      <nav data-side aria-label="Projects" style="box-sizing:border-box;flex:none;width:170px;min-width:110px;max-width:70%;padding:12px;border-right:1px solid var(--casebook-border);background:var(--casebook-bg);overflow-wrap:anywhere;">
        <div style="font-weight:700;margin-bottom:6px;">Projects</div>
        <div style="line-height:1.7;">Q4 launch<br>Brand refresh<br>Hiring plan</div>
      </nav>
      <div style="flex:1;min-width:0;padding:12px;">
        <div style="font-weight:700;margin-bottom:6px;">Q4 launch</div>
        <div style="color:var(--casebook-ink-muted);line-height:1.6;">48 tasks, 12 files, 6 people.</div>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Width you chose</div><div data-chose style="font-size:18px;font-weight:700;">170 px</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Width on screen</div><div data-actual style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Observer callbacks</div><div data-cb style="font-size:18px;font-weight:700;">0</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Loop errors on window</div><div data-err style="font-size:18px;font-weight:700;">0</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const side = $('[data-side]');
  const slider = $('[data-w]');
  const chosen = () => Number(slider.value);

  const paint = () => {
    const w = Math.round(side.getBoundingClientRect().width);
    $('[data-actual]').textContent = `${w} px`;
    $('[data-actual]').style.color = w === chosen() ? OK : BAD;
    $('[data-cb]').textContent = callbacks;
    $('[data-err]').textContent = errors;
    $('[data-err]').style.color = errors ? BAD : OK;
    $('[data-status]').textContent = `Saved width: ${saved}${saved === '-' ? '' : ' px'}.`;
  };

  window.addEventListener('error', (e) => {
    if (!String(e.message).includes('ResizeObserver loop')) return;
    errors++;
    e.preventDefault();
    later(paint, 0);
  }, { signal: ac.signal });

  const observe = () => {
    ro?.disconnect();
    ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        callbacks++;
        if (fixed) {
          saved = Math.round(entry.borderBoxSize[0].inlineSize);
        } else {
          const w = entry.contentRect.width;
          saved = Math.round(w);
          const write = () => { side.style.width = `${w}px`; };
          if ($('[data-raf]').checked) requestAnimationFrame(write); else write();
        }
      }
      later(paint, 0);
    });
    ro.observe(side);
  };

  const reload = () => {
    ro?.disconnect();
    timers.forEach(clearTimeout);
    timers.clear();
    callbacks = 0;
    errors = 0;
    saved = '-';
    side.style.width = `${chosen()}px`;
    paint();
    $('[data-status]').textContent = 'Page painted. Attaching the observer…';
    later(observe, 500);
  };

  slider.addEventListener('input', () => {
    $('[data-wout]').textContent = `${chosen()} px`;
    $('[data-chose]').textContent = `${chosen()} px`;
    side.style.width = `${chosen()}px`;
    if (!ro) observe();
  }, { signal: ac.signal });
  $('[data-reload]').addEventListener('click', reload, { signal: ac.signal });
  reload();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
