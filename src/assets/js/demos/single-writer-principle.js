import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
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
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Load the page and click quickly</button>
    </div>
    <div style="margin-top:10px;padding:10px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <div role="group" aria-label="Date range" style="display:flex;flex-wrap:wrap;gap:4px;">
        ${Object.entries(RANGES).map(([k, v]) => `<button type="button" data-r="${k}" aria-pressed="false" style="${BTN}padding:4px 8px;font-size:12.5px;">${v.replace('Last ', '')}</button>`).join('')}
      </div>
      <div style="margin-top:8px;font-size:12px;color:var(--casebook-ink-muted);">Revenue, <code data-qs>?range=7d</code></div>
      <div data-show style="font-size:20px;font-weight:700;color:var(--casebook-ink);">Last 7 days</div>
    </div>
    <ol data-log style="margin:8px 0 0;padding-left:20px;font-size:12.5px;line-height:1.5;color:var(--casebook-ink);min-height:40px;"></ol>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Ended on</div><div data-end style="font-size:16px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Showed a range you didn't pick</div><div data-wrong style="font-size:16px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Data fetches</div><div data-fetch style="font-size:16px;font-weight:700;">-</div></div>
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
    $('[data-wrong]').style.color = wrong ? BAD : OK;
    $('[data-fetch]').textContent = String(fetches);
    if (picked) {
      $('[data-end]').textContent = RANGES[range].replace('Last ', '');
      $('[data-end]').style.color = range === picked ? OK : BAD;
    }
  };

  const log = (writer, label, value, ignored) => {
    const s = ((performance.now() - t0) / 1000).toFixed(2);
    $('[data-log]').insertAdjacentHTML('beforeend', `<li><span style="color:var(--casebook-ink-muted);">${s} s</span> <strong style="color:${WRITER[writer]};">${label}</strong> ${ignored ? `asked for ${RANGES[value].replace('Last ', '')}: ignored, you already picked` : `→ ${RANGES[value].replace('Last ', '')}`}</li>`);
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
    $('[data-end]').style.color = '';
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
