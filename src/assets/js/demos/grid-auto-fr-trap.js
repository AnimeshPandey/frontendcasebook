import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
    <label class="dk-flex dk-wrap dk-gap-6-10 dk-items-center dk-fs-12-5 dk-ink">
      Container width <input class="dk-flex-1-1-140" type="range" data-w min="140" max="${max}" value="${Math.min(600, max)}"> <output class="dk-mono dk-fs-12" data-wout></output>
    </label>
    <p class="dk-m-12-0-4 dk-mono dk-fs-12 dk-muted">grid-template-columns: ${cols}</p>
    <div class="dk-max-w-full dk-overflow-x-auto dk-border-dashed dk-r-8 dk-bg-surface" data-frame role="region" tabindex="0" aria-label="Request grid">
      <div class="dk-grid dk-gap-10 dk-p-10 dk-ink dk-font-13-1-4-system-ui-sans-serif" data-a style="grid-template-columns:${cols};">
        <div class="dk-p-8 dk-r-6 dk-bg-surface-2"><strong>Request</strong><div class="dk-mono dk-fs-12 dk-mt-4" style="${fixed ? 'overflow-wrap:anywhere;' : ''};">${URL}</div></div>
        <div class="dk-p-8 dk-r-6 dk-bg-surface-2"><strong>Status</strong><div class="dk-mt-4">200 OK in 182 ms</div></div>
      </div>
    </div>
    <p class="dk-m-t6 dk-fs-12-5" data-aout></p>
    <p class="dk-m-14-0-4 dk-mono dk-fs-12 dk-muted">grid-template-columns: ${cards}</p>
    <div class="dk-max-w-full dk-overflow-x-auto dk-border-dashed dk-r-8 dk-bg-surface" data-frame role="region" tabindex="0" aria-label="Plans grid">
      <div class="dk-grid dk-gap-10 dk-p-10 dk-ink dk-font-13-1-4-system-ui-sans-serif" data-b style="grid-template-columns:${cards};">
        <div class="dk-p-10 dk-r-6 dk-bg-surface-2"><strong>Starter</strong><div>$9 a month</div></div>
        <div class="dk-p-10 dk-r-6 dk-bg-surface-2"><strong>Team</strong><div>$29 a month</div></div>
      </div>
    </div>
    <p class="dk-m-t6 dk-fs-12-5" data-bout></p>`;

  const range = vp.querySelector('[data-w]');
  const frames = vp.querySelectorAll('[data-frame]');
  const a = vp.querySelector('[data-a]');
  const b = vp.querySelector('[data-b]');
  const line = (el, text, bad) => { el.innerHTML = text; el.style.color = bad ? BAD : OK; el.dataset.mark = bad ? 'bad' : 'ok'; };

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
