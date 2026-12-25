import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';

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
    <div class="dk-flex dk-wrap dk-gap-8-14 dk-items-center dk-fs-13 dk-ink">
      <button class="dk-btn" type="button" data-reload>Reload the app</button>
      <label class="dk-flex dk-gap-6 dk-items-center">Drag the sidebar to <input class="dk-w-110" type="range" data-w min="110" max="200" step="10" value="170"> <output data-wout>170 px</output></label>
      ${fixed ? '' : '<label class="dk-flex dk-gap-6 dk-items-center"><input type="checkbox" data-raf> Silence the error with requestAnimationFrame</label>'}
    </div>
    <p class="dk-m-t8 dk-fs-12 dk-muted dk-break">Observer callback: ${fixed ? '<code>saveWidth(entry.borderBoxSize[0].inlineSize)</code>, read only' : '<code>sidebar.style.width = entry.contentRect.width + "px"</code>, then save it'}</p>
    <div class="dk-flex dk-h-150 dk-mt-8 dk-border dk-r-10 dk-overflow-hidden dk-fs-12-5 dk-ink">
      <nav class="dk-border-box dk-flex-none dk-w-170 dk-min-w-110 dk-max-w-70pct dk-p-12 dk-border-r dk-bg dk-break" data-side aria-label="Projects">
        <div class="dk-fw-700 dk-mb-6">Projects</div>
        <div class="dk-lh-1-7">Q4 launch<br>Brand refresh<br>Hiring plan</div>
      </nav>
      <div class="dk-flex-1 dk-min-w-0 dk-p-12">
        <div class="dk-fw-700 dk-mb-6">Q4 launch</div>
        <div class="dk-muted dk-lh-16">48 tasks, 12 files, 6 people.</div>
      </div>
    </div>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Width you chose</div><div class="dk-fs-18 dk-fw-700" data-chose>170 px</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Width on screen</div><div class="dk-fs-18 dk-fw-700" data-actual>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Observer callbacks</div><div class="dk-fs-18 dk-fw-700" data-cb>0</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Loop errors on window</div><div class="dk-fs-18 dk-fw-700" data-err>0</div></div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-status role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  const side = $('[data-side]');
  const slider = $('[data-w]');
  const chosen = () => Number(slider.value);

  const paint = () => {
    const w = Math.round(side.getBoundingClientRect().width);
    $('[data-actual]').textContent = `${w} px`;
    $('[data-actual]').style.color = w === chosen() ? OK : BAD; $('[data-actual]').dataset.mark = w === chosen() ? 'ok' : 'bad';
    $('[data-cb]').textContent = callbacks;
    $('[data-err]').textContent = errors;
    $('[data-err]').style.color = errors ? BAD : OK; $('[data-err]').dataset.mark = errors ? 'bad' : 'ok';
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
