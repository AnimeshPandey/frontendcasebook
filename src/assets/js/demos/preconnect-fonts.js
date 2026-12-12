import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const CONNECT = '#8A7F72';
const DOWNLOAD = '#B8562F';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const BLOCK = 3000;

function plan(mode, r, selfHost) {
  const head = 4 * r;
  const rows = [{ label: 'HTML, your site', parts: [[0, 3 * r, 'c'], [3 * r, head, 'd']] }];
  let font;
  let css;
  let wasted = 0;
  let conns = 1;
  if (mode === 'broken') {
    rows.push({ label: 'preconnect static.cdn.example, no crossorigin', parts: [[head, head + r, 'c'], [head + r, head + 3 * r, 'x']] });
    wasted = 2 * r;
    css = head + 4 * r + 50;
    rows.push({ label: 'CSS, fonts.cdn.example', parts: [[head, head + 3 * r, 'c'], [head + 3 * r, css, 'd']] });
    font = css + 3 * r + 150;
    rows.push({ label: 'Font file, found in the CSS', parts: [[css, css + 2 * r, 'c'], [css + 2 * r, font, 'd']] });
    conns = 4;
  } else if (selfHost) {
    css = head + r + 50;
    font = head + r + 150;
    rows.push({ label: 'preload font, your site', parts: [[head, font, 'd']] });
    rows.push({ label: 'CSS, your site', parts: [[head, css, 'd']] });
  } else {
    font = head + 4 * r + 150;
    css = head + 4 * r + 50;
    rows.push({ label: 'preload font, crossorigin', parts: [[head, head + 3 * r, 'c'], [head + 3 * r, font, 'd']] });
    rows.push({ label: 'CSS, fonts.cdn.example', parts: [[head, head + 3 * r, 'c'], [head + 3 * r, css, 'd']] });
    conns = 3;
  }
  const ready = Math.max(font, css);
  return { rows, ready, visible: Math.min(ready, BLOCK), swap: ready > BLOCK, wasted, conns };
}

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let raf = 0;
  teardown = () => { ac.abort(); cancelAnimationFrame(raf); };
  const fixed = mode === 'fixed';

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;font-size:13px;color:var(--casebook-ink);">
      <button type="button" data-replay style="${BTN}font-weight:600;">Replay the page load</button>
      <label style="display:flex;gap:6px;align-items:center;max-width:100%;">Network <select data-net style="font:inherit;font-size:16px;padding:2px 4px;min-width:0;"><option value="50">Fast, 50 ms round trip</option><option value="150" selected>Mobile, 150 ms</option><option value="300">Slow, 300 ms</option></select></label>
      ${fixed ? '<label style="display:flex;gap:6px;align-items:center;"><input type="checkbox" data-self> Self-host the font and CSS</label>' : ''}
    </div>
    <p data-code style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;"></p>
    <div style="margin-top:8px;padding:12px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);">
      <div data-head style="font-family:Georgia,serif;font-size:24px;font-weight:700;color:var(--casebook-ink);">Spring collection</div>
      <div style="font-size:12px;color:var(--casebook-ink-muted);" data-headnote></div>
    </div>
    <div data-fall style="position:relative;margin-top:8px;font-size:11.5px;color:var(--casebook-ink);"></div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px;font-size:11.5px;color:var(--casebook-ink-muted);">
      <span><span style="display:inline-block;width:10px;height:8px;background:${CONNECT};"></span> Connecting</span>
      <span><span style="display:inline-block;width:10px;height:8px;background:${DOWNLOAD};"></span> Downloading</span>
      <span><span style="display:inline-block;width:10px;height:8px;background:repeating-linear-gradient(45deg,${BAD} 0 2px,transparent 2px 4px);"></span> Connection the font can't use</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Headline visible at</div><div data-vis style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Connections opened</div><div data-conns style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Connection work wasted</div><div data-waste style="font-size:18px;font-weight:700;">-</div></div>
    </div>`;

  const $ = (s) => vp.querySelector(s);
  const current = () => plan(mode, Number($('[data-net]').value), fixed && $('[data-self]')?.checked);

  const draw = () => {
    const p = current();
    const self = fixed && $('[data-self]')?.checked;
    $('[data-code]').innerHTML = fixed
      ? (self ? '<code>&lt;link rel="preload" href="/fonts/display.woff2" as="font" type="font/woff2" crossorigin&gt;</code>' : '<code>&lt;link rel="preload" href="https://static.cdn.example/display.woff2" as="font" type="font/woff2" crossorigin&gt;</code>')
      : '<code>&lt;link rel="preconnect" href="https://static.cdn.example"&gt;</code>, then the font is found inside the CSS';
    const max = Math.max(p.ready, 1000) * 1.08;
    const pct = (ms) => `${(ms / max) * 100}%`;
    const color = { c: CONNECT, d: DOWNLOAD, x: `repeating-linear-gradient(45deg,${BAD} 0 3px,transparent 3px 6px)` };
    $('[data-fall]').innerHTML = p.rows.map((row) => `
      <div style="margin:0 0 6px;">
        <div style="margin-bottom:2px;overflow-wrap:anywhere;">${row.label}</div>
        <div style="position:relative;height:10px;background:var(--casebook-border);border-radius:2px;">${row.parts.map(([a, z, k]) => `<span style="position:absolute;top:0;bottom:0;left:${pct(a)};width:${pct(z - a)};background:${color[k]};"></span>`).join('')}</div>
      </div>`).join('') + `<div aria-hidden="true" style="position:absolute;top:0;bottom:0;left:${pct(p.ready)};border-left:2px dashed ${OK};"></div>`;
    $('[data-vis]').textContent = `${(p.ready / 1000).toFixed(2)} s`;
    $('[data-vis]').style.color = p.ready > 1500 ? BAD : OK;
    $('[data-conns]').textContent = p.conns;
    $('[data-waste]').textContent = p.wasted ? `${p.wasted} ms` : 'None';
    $('[data-waste]').style.color = p.wasted ? BAD : OK;
    $('[data-headnote]').textContent = p.swap ? `Invisible for 3 s, then shown in a fallback font, then swapped at ${(p.ready / 1000).toFixed(2)} s.` : `Invisible until the font arrives at ${(p.ready / 1000).toFixed(2)} s.`;
    return p;
  };

  const replay = () => {
    const p = draw();
    cancelAnimationFrame(raf);
    const head = $('[data-head]');
    if (PRM) { head.style.visibility = 'visible'; return; }
    head.style.visibility = 'hidden';
    head.style.fontFamily = 'Georgia,serif';
    const t0 = performance.now();
    const tick = () => {
      const t = performance.now() - t0;
      if (t >= p.ready) { head.style.visibility = 'visible'; head.style.fontFamily = 'Georgia,serif'; return; }
      if (p.swap && t >= BLOCK) { head.style.visibility = 'visible'; head.style.fontFamily = 'system-ui,sans-serif'; }
      raf = requestAnimationFrame(tick);
    };
    tick();
  };

  $('[data-replay]').addEventListener('click', replay, { signal: ac.signal });
  $('[data-net]').addEventListener('change', draw, { signal: ac.signal });
  $('[data-self]')?.addEventListener('change', draw, { signal: ac.signal });
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
