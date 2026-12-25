import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const mark = (c) => ({ [OK]: ' data-mark="ok"', [BAD]: ' data-mark="bad"' })[c] || '';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const RANGES = { '7d': 'Last 7 days', '30d': 'Last 30 days', '90d': 'Last 90 days', '12m': 'Last 12 months' };
const URL_LAG = 350;
const SAVED_AT = 600;
const SAVED = '90d';
const CLICKS = [[150, '30d'], [300, '90d'], [450, '12m']];
const WRITER = { click: 'color-mix(in srgb, #3B6EA5 60%, var(--casebook-ink))', url: 'color-mix(in srgb, #8A5A9E 60%, var(--casebook-ink))', saved: 'color-mix(in srgb, #B8562F 60%, var(--casebook-ink))', owner: OK };

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  teardown = () => { ac.abort(); timers.forEach(clearTimeout); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8">
      <button class="dk-btn" type="button" data-run>Load the page and click quickly</button>
    </div>
    <div class="dk-mt-10 dk-p-10 dk-border dk-r-10 dk-bg">
      <div class="dk-flex dk-wrap dk-gap-4" role="group" aria-label="Date range">
        ${Object.entries(RANGES).map(([k, v]) => `<button type="button" data-r="${k}" aria-pressed="false" style="${BTN}padding:4px 8px;font-size:12.5px;">${v.replace('Last ', '')}</button>`).join('')}
      </div>
      <div class="dk-mt-8 dk-fs-12 dk-muted">Revenue, <code data-qs>?range=7d</code></div>
      <div class="dk-fs-20 dk-fw-700 dk-ink" data-show>Last 7 days</div>
    </div>
    <ol class="dk-m-t8 dk-pl-20 dk-fs-12-5 dk-lh-15 dk-ink dk-min-h-40" data-log></ol>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Ended on</div><div class="dk-fs-16 dk-fw-700" data-end>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Showed a range you didn't pick</div><div class="dk-fs-16 dk-fw-700" data-wrong>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Data fetches</div><div class="dk-fs-16 dk-fw-700" data-fetch>-</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  let range = '7d';
  let picked = null;
  let wrong = 0;
  let fetches = 0;
  let t0 = performance.now();

  const paint = () => {
    $('[data-show]').textContent = RANGES[range];
    vp.querySelectorAll('[data-r]').forEach((b) => {
      const on = b.dataset.r === range;
      b.setAttribute('aria-pressed', String(on));
      b.style.background = on ? 'var(--casebook-ink)' : 'var(--casebook-bg)';
      b.style.color = on ? 'var(--casebook-bg)' : 'var(--casebook-ink)';
    });
    $('[data-wrong]').textContent = `${wrong} time${wrong === 1 ? '' : 's'}`;
    $('[data-wrong]').style.color = wrong ? BAD : OK; $('[data-wrong]').dataset.mark = wrong ? 'bad' : 'ok';
    $('[data-fetch]').textContent = String(fetches);
    if (picked) {
      $('[data-end]').textContent = RANGES[range].replace('Last ', '');
      $('[data-end]').style.color = range === picked ? OK : BAD; $('[data-end]').dataset.mark = range === picked ? 'ok' : 'bad';
    }
  };

  const log = (writer, label, value, ignored) => {
    const s = ((performance.now() - t0) / 1000).toFixed(2);
    $('[data-log]').insertAdjacentHTML('beforeend', `<li><span class="dk-muted">${s} s</span> <strong style="color:${WRITER[writer]};"${mark(WRITER[writer])}>${label}</strong> ${ignored ? `asked for ${RANGES[value].replace('Last ', '')}: ignored, you already picked` : `→ ${RANGES[value].replace('Last ', '')}`}</li>`);
  };

  const write = (writer, label, value) => {
    log(writer, label, value, false);
    if (value !== range) {
      fetches++;
      if (picked && value !== picked) wrong++;
    }
    range = value;
    paint();
  };

  const setUrl = (value, echo) => later(() => {
    $('[data-qs]').textContent = `?range=${value}`;
    if (echo) write('url', 'URL sync effect', value);
  }, URL_LAG);

  const pick = (value) => {
    picked = value;
    write(fixed ? 'owner' : 'click', fixed ? 'Click, via the owner' : 'Click handler', value);
    setUrl(value, !fixed);
  };

  const savedArrives = () => {
    if (fixed) {
      if (picked) { log('owner', 'Saved preference', SAVED, true); return; }
      write('owner', 'Owner, saved preference', SAVED);
      setUrl(SAVED, false);
      return;
    }
    write('saved', 'Saved-preference fetch', SAVED);
    setUrl(SAVED, true);
  };

  const reset = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    range = '7d';
    picked = null;
    wrong = 0;
    fetches = 0;
    t0 = performance.now();
    $('[data-log]').innerHTML = '';
    $('[data-qs]').textContent = '?range=7d';
    $('[data-end]').textContent = '-';
    $('[data-end]').style.color = ''; delete $('[data-end]').dataset.mark;
    paint();
  };

  $('[data-run]').addEventListener('click', () => {
    reset();
    later(savedArrives, SAVED_AT);
    CLICKS.forEach(([at, v]) => later(() => pick(v), at));
  }, { signal: ac.signal });
  vp.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', () => pick(b.dataset.r), { signal: ac.signal }));
  paint();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
