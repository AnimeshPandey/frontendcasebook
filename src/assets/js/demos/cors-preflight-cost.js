import { wireToggleDemo, PRM } from './_demo-utils.js';

const RTT = 150;
const OPTIONS_MS = 5;
const GET_MS = 60;
const MAX_AGE_DEFAULT = 5;
const MAX_AGE_FIXED = 7200;
const PATHS = ['/me', '/projects', '/alerts', '/usage', '/billing', '/team'];
const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const PRE = '#C98A1B';
const REQ = '#2F6FA8';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const maxAge = fixed ? MAX_AGE_FIXED : MAX_AGE_DEFAULT;
  const cache = new Map();
  let clock = 0;
  let total = 0;

  vp.innerHTML = `
    <div style="${MONO}color:var(--casebook-ink-muted);line-height:1.6;margin-bottom:10px;">
      <div>Page: https://app.example.com → API: https://api.example.com</div>
      <div>Request: GET /projects${fixed ? '' : '?_=&lt;timestamp&gt;'} · Authorization: Bearer …${fixed ? '' : ' · Content-Type: application/json'}</div>
      <div>Preflight response: ${fixed ? `Access-Control-Max-Age: ${MAX_AGE_FIXED}` : `no Access-Control-Max-Age (browser default ${MAX_AGE_DEFAULT} s)`}</div>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-load style="${BTN}">Load dashboard</button>
      <button type="button" data-again style="${BTN}">Load again 30 s later</button>
      <button type="button" data-reset style="${BTN}">Reset</button>
    </div>
    <div data-fall style="margin-top:12px;"></div>
    <div style="display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:8px;font-size:12px;color:var(--casebook-ink-muted);">
      <span><span aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${PRE};"></span> OPTIONS preflight</span>
      <span><span aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${REQ};"></span> GET</span>
      <span>Round trip ${RTT} ms, server ${GET_MS} ms</span>
    </div>
    <p data-summary role="status" style="margin:10px 0 0;font-size:13px;color:var(--casebook-ink);">Press "Load dashboard".</p>`;

  const fall = vp.querySelector('[data-fall]');
  const summary = vp.querySelector('[data-summary]');

  const load = (label) => {
    const rows = PATHS.map((path) => {
      const url = fixed ? path : `${path}?_=${Math.round(clock * 1000)}`;
      const hit = (cache.get(url) ?? -1) > clock;
      const pre = hit ? 0 : RTT + OPTIONS_MS;
      if (!hit) cache.set(url, clock + maxAge);
      return { url, pre, req: RTT + GET_MS };
    });
    const ready = Math.max(...rows.map((r) => r.pre + r.req));
    const preflights = rows.filter((r) => r.pre).length;
    total += preflights;
    clock += ready / 1000;
    const scale = Math.max(ready, 2 * RTT + OPTIONS_MS + GET_MS);
    fall.innerHTML = `<p style="margin:0 0 6px;font-size:12.5px;font-weight:600;color:var(--casebook-ink);">${label}</p>` + rows.map((r) => `
      <div style="display:grid;grid-template-columns:minmax(0,150px) 1fr;gap:4px 10px;align-items:center;margin-bottom:4px;">
        <span style="${MONO}overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--casebook-ink);" title="${r.url}">${r.url}</span>
        <span style="display:flex;height:16px;border-radius:3px;overflow:hidden;background:var(--casebook-border);">
          ${r.pre ? `<span data-bar style="width:0;flex:none;background:${PRE};" data-w="${(r.pre / scale) * 100}"></span>` : ''}
          <span data-bar style="width:0;flex:none;background:${REQ};" data-w="${(r.req / scale) * 100}"></span>
        </span>
      </div>`).join('');
    const bars = fall.querySelectorAll('[data-bar]');
    const grow = () => bars.forEach((b) => { b.style.width = `${b.dataset.w}%`; });
    if (PRM) grow();
    else { bars.forEach((b) => { b.style.transition = 'width .4s ease-out'; }); requestAnimationFrame(() => requestAnimationFrame(grow)); }
    summary.innerHTML = `This load: <strong>${rows.length + preflights} requests</strong>, <strong style="color:${preflights ? BAD : OK};">${preflights} preflights</strong>. Dashboard ready after <strong>${ready} ms</strong>. Preflights so far: ${total}.`
      + (fixed && preflights ? ' Max-Age only helps the next request to the same URL, so the first load still pays.' : '')
      + (!fixed ? ' The timestamp makes every URL new, so nothing can be reused.' : '');
  };

  vp.querySelector('[data-load]').addEventListener('click', () => load('Load'), { signal: ac.signal });
  vp.querySelector('[data-again]').addEventListener('click', () => { clock += 30; load('Load again, 30 s later'); }, { signal: ac.signal });
  vp.querySelector('[data-reset]').addEventListener('click', () => setup(vp, mode), { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
