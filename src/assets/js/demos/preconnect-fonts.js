import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const CONNECT = 'var(--casebook-border-2)';
const DOWNLOAD = 'var(--casebook-accent)';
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
    <div class="dk-flex dk-wrap dk-gap-8-14 dk-items-center dk-fs-13 dk-ink">
      <button class="dk-btn" type="button" data-replay>Replay the page load</button>
      <label class="dk-flex dk-gap-6 dk-items-center dk-max-w-full">Network <select class="dk-font-inherit dk-fs-16 dk-p-2-4 dk-min-w-0" data-net><option value="50">Fast, 50 ms round trip</option><option value="150" selected>Mobile, 150 ms</option><option value="300">Slow, 300 ms</option></select></label>
      ${fixed ? '<label class="dk-flex dk-gap-6 dk-items-center"><input type="checkbox" data-self> Self-host the font and CSS</label>' : ''}
    </div>
    <p class="dk-m-t8 dk-fs-12 dk-muted dk-break" data-code></p>
    <div class="dk-mt-8 dk-p-12 dk-border dk-r-10 dk-bg">
      <div class="dk-ff-georgia-serif dk-fs-24 dk-fw-700 dk-ink" data-head>Spring collection</div>
      <div class="dk-fs-12 dk-muted" data-headnote></div>
    </div>
    <div class="dk-relative dk-mt-8 dk-fs-11-5 dk-ink" data-fall></div>
    <div class="dk-flex dk-wrap dk-gap-10 dk-mt-6 dk-fs-11-5 dk-muted">
      <span><span class="dk-inline-block dk-w-10 dk-h-8 dk-bg-border-2"></span> Connecting</span>
      <span><span class="dk-inline-block dk-w-10 dk-h-8 dk-bg-accent"></span> Downloading</span>
      <span><span style="display:inline-block;width:10px;height:8px;background:repeating-linear-gradient(45deg,${BAD} 0 2px,transparent 2px 4px);"></span> Connection the font can't use</span>
    </div>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Headline visible at</div><div class="dk-fs-18 dk-fw-700" data-vis>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Connections opened</div><div class="dk-fs-18 dk-fw-700" data-conns>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Connection work wasted</div><div class="dk-fs-18 dk-fw-700" data-waste>-</div></div>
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
      <div class="dk-m-b6">
        <div class="dk-mb-2 dk-break">${row.label}</div>
        <div class="dk-relative dk-h-10 dk-bg-border dk-r-2">${row.parts.map(([a, z, k]) => `<span class="dk-absolute dk-top-0 dk-bottom-0" style="left:${pct(a)};width:${pct(z - a)};background:${color[k]};"></span>`).join('')}</div>
      </div>`).join('') + `<div class="dk-absolute dk-top-0 dk-bottom-0 dk-border-left-2-dashed-ok" aria-hidden="true" style="left:${pct(p.ready)};"></div>`;
    $('[data-vis]').textContent = `${(p.ready / 1000).toFixed(2)} s`;
    $('[data-vis]').style.color = p.ready > 1500 ? BAD : OK; $('[data-vis]').dataset.mark = p.ready > 1500 ? 'bad' : 'ok';
    $('[data-conns]').textContent = p.conns;
    $('[data-waste]').textContent = p.wasted ? `${p.wasted} ms` : 'None';
    $('[data-waste]').style.color = p.wasted ? BAD : OK; $('[data-waste]').dataset.mark = p.wasted ? 'bad' : 'ok';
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
