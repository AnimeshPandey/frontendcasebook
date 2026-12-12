import { wireToggleDemo, PRM } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const RTT = 150;
const KBPS = 1638.4 / 8;
const HTML = 14;
const INLINE = 11;
const SHEET = 18;
const ms = (kb) => RTT + (kb / KBPS) * 1000;

function model(mode) {
  return [1, 2, 3, 4, 5].map((n) => {
    const first = n === 1;
    if (mode === 'broken') {
      const paint = ms(HTML + INLINE);
      return { n, paint, kb: HTML + INLINE + (first ? SHEET : 0), shift: first ? paint + ms(SHEET) : null };
    }
    return { n, paint: first ? ms(HTML) + ms(SHEET) : ms(HTML), kb: HTML + (first ? SHEET : 0), shift: null };
  });
}

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const timers = new Set();
  teardown = () => timers.forEach(clearTimeout);
  const views = model(mode);
  const other = model(mode === 'broken' ? 'fixed' : 'broken');
  const max = 700;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Visit five pages</button>
    </div>
    <div style="margin-top:10px;font-size:12px;color:var(--casebook-ink-muted);">First paint per page view, and KB of HTML and CSS downloaded. Red means slower than the other approach.</div>
    <div data-rows style="display:grid;gap:6px;margin-top:6px;font-size:12.5px;color:var(--casebook-ink);"></div>
    <div data-total style="margin-top:10px;font-size:12.5px;color:var(--casebook-ink);"></div>
    <div data-preview style="margin-top:10px;padding:10px;border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:12.5px;color:var(--casebook-ink);min-height:84px;"></div>`;

  const $ = (s) => vp.querySelector(s);
  const tabs = (styled) => styled
    ? `<div style="display:flex;gap:4px;"><span style="padding:4px 10px;border-radius:6px 6px 0 0;background:var(--casebook-ink);color:var(--casebook-bg);">npm</span><span style="padding:4px 10px;border:1px solid var(--casebook-border);border-radius:6px 6px 0 0;">pnpm</span></div><pre style="margin:0;padding:8px;border:1px solid var(--casebook-border);font-size:12px;">npm install casebook</pre>`
    : '<div>npm</div><div>pnpm</div><div>npm install casebook</div><div>pnpm add casebook</div>';

  const row = (v) => `<div style="display:grid;grid-template-columns:52px 1fr 62px;gap:8px;align-items:center;">
      <span>View ${v.n}</span>
      <span style="position:relative;height:14px;border-radius:4px;background:var(--casebook-border);overflow:hidden;">
        <span style="position:absolute;inset:0 auto 0 0;width:${(v.paint / max) * 100}%;background:${v.paint > other[v.n - 1].paint ? BAD : OK};${PRM ? '' : 'transition:width .4s;'}"></span>
      </span>
      <span style="font-variant-numeric:tabular-nums;">${Math.round(v.paint)} ms<br><span style="color:var(--casebook-ink-muted);">${v.kb} KB</span></span>
    </div>`;

  $('[data-preview]').innerHTML = '<span style="color:var(--casebook-ink-muted);">The code tabs from page 1 appear here.</span>';
  $('[data-run]').addEventListener('click', () => {
    timers.forEach(clearTimeout);
    $('[data-rows]').innerHTML = '';
    $('[data-total]').textContent = '';
    views.forEach((v, i) => {
      const id = setTimeout(() => {
        $('[data-rows]').insertAdjacentHTML('beforeend', row(v));
        if (i === 0) {
          $('[data-preview]').innerHTML = `<strong>Page 1 at first paint</strong>${tabs(mode !== 'broken')}`;
          if (v.shift) {
            const s = setTimeout(() => {
              $('[data-preview]').innerHTML = `<strong>Page 1 at ${Math.round(v.shift)} ms</strong> <span style="color:${BAD};">full CSS arrived, the tabs jumped</span>${tabs(true)}`;
            }, PRM ? 0 : 900);
            timers.add(s);
          }
        }
        if (i === views.length - 1) {
          const kb = views.reduce((a, b) => a + b.kb, 0);
          const repeat = views.slice(1).reduce((a, b) => a + b.paint, 0) / 4;
          $('[data-total]').innerHTML = `Five views: <strong>${kb} KB</strong> of HTML and CSS. First view <strong>${Math.round(views[0].paint)} ms</strong>, repeat views <strong>${Math.round(repeat)} ms</strong> each.${mode === 'broken' ? ` <span style="color:${BAD};">One layout shift on view 1.</span>` : ''}`;
        }
      }, PRM ? 0 : i * 350);
      timers.add(id);
    });
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
