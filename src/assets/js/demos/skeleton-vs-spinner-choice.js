import { wireToggleDemo } from './_demo-utils.js';

const LOAD_MS = 1200;
const COUNT = 4;
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CARD = 'height:46px;box-sizing:border-box;padding:6px 10px;border:1px solid var(--casebook-border);border-radius:8px;';
const PRM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0;

const list = (items) => `<ul role="list" style="list-style:none;margin:0;padding:0;display:grid;gap:8px;">${items}</ul>`;
const card = (i) => `<li style="${CARD}background:var(--casebook-surface);"><strong style="font-size:13px;">Rain jacket ${i + 1}</strong><span style="display:block;font-size:12px;color:var(--casebook-ink-muted);">$${48 + i * 6}.00</span></li>`;
const ghost = () => `<li style="${CARD}background:var(--casebook-surface-2);"></li>`;
const spinner = () => `<div style="height:46px;display:flex;align-items:center;justify-content:center;gap:8px;font-size:12px;color:var(--casebook-ink-muted);"><span aria-hidden="true" style="width:22px;height:22px;box-sizing:border-box;border:3px solid var(--casebook-border);border-top-color:var(--casebook-accent);border-radius:50%;${PRM ? '' : 'animation:cbk-spin .8s linear infinite;'}"></span>Searching…</div><style>@keyframes cbk-spin{to{transform:rotate(360deg)}}</style>`;

function setup(vp, mode) {
  clearTimeout(timer);
  const skeleton = mode === 'fixed';
  vp.innerHTML = `<div style="padding:12px 14px;">
    <fieldset style="border:0;padding:0;margin:0 0 8px;display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;">
      <legend style="font-size:12px;color:var(--casebook-ink-muted);padding:0;margin-bottom:4px;">The search will return</legend>
      <label><input type="radio" name="cbk-svs-n" value="${COUNT}" checked> ${COUNT} results</label>
      <label><input type="radio" name="cbk-svs-n" value="0"> No results</label>
    </fieldset>
    <button type="button" data-go style="${BTN}">Search</button>
    <div data-box aria-busy="false" style="margin-top:10px;"></div>
    <p data-below style="margin:10px 0 0;padding-top:8px;border-top:1px dashed var(--casebook-border);font-size:12px;color:var(--casebook-ink-muted);">The next section starts here</p>
    <p data-out role="status" style="margin:8px 0 0;font-size:13px;"></p>
  </div>`;
  const box = vp.querySelector('[data-box]');
  const below = vp.querySelector('[data-below]');
  const out = vp.querySelector('[data-out]');

  vp.querySelector('[data-go]').addEventListener('click', () => {
    clearTimeout(timer);
    const n = Number(vp.querySelector('input[name="cbk-svs-n"]:checked').value);
    box.setAttribute('aria-busy', 'true');
    box.innerHTML = skeleton ? list(Array.from({ length: COUNT }, ghost).join('')) : spinner();
    out.textContent = '';
    const y0 = below.offsetTop;
    timer = setTimeout(() => {
      box.innerHTML = n
        ? list(Array.from({ length: n }, (_, i) => card(i)).join(''))
        : '<p style="margin:0;padding:12px 0;font-size:13px;">No jackets match your search.</p>';
      box.setAttribute('aria-busy', 'false');
      const moved = below.offsetTop - y0;
      const dir = moved > 0 ? ' down' : moved < 0 ? ' up' : '';
      out.innerHTML = `${skeleton ? `The skeleton showed ${COUNT} cards` : 'The spinner showed no shape'}; ${n ? `${n} results` : 'no results'} arrived. The line below moved <strong style="color:${moved ? 'var(--casebook-critical)' : 'var(--casebook-ok)'};">${Math.abs(moved)} px${dir}</strong>.`;
    }, LOAD_MS);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
