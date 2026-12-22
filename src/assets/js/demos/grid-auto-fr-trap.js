import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const MONO = 'font-family:var(--casebook-mono,monospace);font-size:12px;';
const URL = 'https://api.example.com/v2/reports/export?from=2026-01-01&amp;to=2026-12-31&amp;format=csv';

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const cols = fixed ? 'minmax(0, 1fr) minmax(0, 1fr)' : '1fr 1fr';
  const cards = fixed ? 'repeat(auto-fit, minmax(min(170px, 100%), 1fr))' : 'repeat(auto-fill, minmax(170px, 1fr))';
  const max = Math.max(220, Math.min(640, vp.clientWidth || 640));

  vp.innerHTML = `
    <label style="display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;font-size:12.5px;color:var(--casebook-ink);">
      Container width <input type="range" data-w min="140" max="${max}" value="${Math.min(600, max)}" style="flex:1 1 140px;"> <output data-wout style="${MONO}"></output>
    </label>
    <p style="margin:12px 0 4px;${MONO}color:var(--casebook-ink-muted);">grid-template-columns: ${cols}</p>
    <div data-frame role="region" tabindex="0" aria-label="Request grid" style="max-width:100%;overflow-x:auto;border:1px dashed var(--casebook-border);border-radius:8px;background:var(--casebook-surface);">
      <div data-a style="display:grid;grid-template-columns:${cols};gap:10px;padding:10px;color:var(--casebook-ink);font:13px/1.4 system-ui,sans-serif;">
        <div style="padding:8px;border-radius:6px;background:var(--casebook-surface-2);"><strong>Request</strong><div style="${MONO}margin-top:4px;${fixed ? 'overflow-wrap:anywhere;' : ''}">${URL}</div></div>
        <div style="padding:8px;border-radius:6px;background:var(--casebook-surface-2);"><strong>Status</strong><div style="margin-top:4px;">200 OK in 182 ms</div></div>
      </div>
    </div>
    <p data-aout style="margin:6px 0 0;font-size:12.5px;"></p>
    <p style="margin:14px 0 4px;${MONO}color:var(--casebook-ink-muted);">grid-template-columns: ${cards}</p>
    <div data-frame role="region" tabindex="0" aria-label="Plans grid" style="max-width:100%;overflow-x:auto;border:1px dashed var(--casebook-border);border-radius:8px;background:var(--casebook-surface);">
      <div data-b style="display:grid;grid-template-columns:${cards};gap:10px;padding:10px;color:var(--casebook-ink);font:13px/1.4 system-ui,sans-serif;">
        <div style="padding:10px;border-radius:6px;background:var(--casebook-surface-2);"><strong>Starter</strong><div>$9 a month</div></div>
        <div style="padding:10px;border-radius:6px;background:var(--casebook-surface-2);"><strong>Team</strong><div>$29 a month</div></div>
      </div>
    </div>
    <p data-bout style="margin:6px 0 0;font-size:12.5px;"></p>`;

  const range = vp.querySelector('[data-w]');
  const frames = vp.querySelectorAll('[data-frame]');
  const a = vp.querySelector('[data-a]');
  const b = vp.querySelector('[data-b]');
  const line = (el, text, bad) => { el.innerHTML = text; el.style.color = bad ? BAD : OK; };

  const update = () => {
    const w = Number(range.value);
    vp.querySelector('[data-wout]').textContent = `${w}px`;
    frames.forEach((f) => { f.style.width = `${w}px`; });
    const [c1, c2] = [...a.children].map((c) => Math.round(c.getBoundingClientRect().width));
    const overA = frames[0].scrollWidth - frames[0].clientWidth;
    line(vp.querySelector('[data-aout]'), `Columns: ${c1}px and ${c2}px${overA > 0 ? `, overflowing by ${overA}px` : ''}.`, Math.abs(c1 - c2) > 2 || overA > 0);
    const inner = b.clientWidth - 20;
    const used = [...b.children].reduce((sum, c) => sum + c.getBoundingClientRect().width, 0) + 10;
    const fill = Math.min(100, Math.round((used / inner) * 100));
    const overB = frames[1].scrollWidth - frames[1].clientWidth;
    line(vp.querySelector('[data-bout]'), `The two cards fill ${fill}% of the row${overB > 0 ? `, overflowing by ${overB}px` : ''}.`, fill < 98 || overB > 0);
  };
  range.addEventListener('input', update, { signal: ac.signal });
  update();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
