import { wireToggleDemo } from './_demo-utils.js';

const LOAD_MS = 1200;
const COUNT = 4;
const PRM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0;

const list = (items) => `<ul class="dk-list-none dk-m-0 dk-p-0 dk-grid dk-gap-8" role="list">${items}</ul>`;
const card = (i) => `<li class="dk-h-46 dk-border-box dk-p-6-10 dk-border dk-r-8 dk-bg-surface"><strong class="dk-fs-13">Rain jacket ${i + 1}</strong><span class="dk-block dk-fs-12 dk-muted">$${48 + i * 6}.00</span></li>`;
const ghost = () => `<li class="dk-h-46 dk-border-box dk-p-6-10 dk-border dk-r-8 dk-bg-surface-2"></li>`;
const spinner = () => `<div class="dk-h-46 dk-flex dk-items-center dk-justify-center dk-gap-8 dk-fs-12 dk-muted"><span aria-hidden="true" style="width:22px;height:22px;box-sizing:border-box;border:3px solid var(--casebook-border);border-top-color:var(--casebook-accent);border-radius:50%;${PRM ? '' : 'animation:cbk-spin .8s linear infinite;'}"></span>Searching…</div><style>@keyframes cbk-spin{to{transform:rotate(360deg)}}</style>`;

function setup(vp, mode) {
  clearTimeout(timer);
  const skeleton = mode === 'fixed';
  vp.innerHTML = `<div class="dk-p-12-14">
    <fieldset class="dk-border-0 dk-p-0 dk-m-b8 dk-flex dk-wrap dk-gap-4-14 dk-fs-13">
      <legend class="dk-fs-12 dk-muted dk-p-0 dk-mb-4">The search will return</legend>
      <label><input type="radio" name="cbk-svs-n" value="${COUNT}" checked> ${COUNT} results</label>
      <label><input type="radio" name="cbk-svs-n" value="0"> No results</label>
    </fieldset>
    <button class="dk-btn" type="button" data-go>Search</button>
    <div class="dk-mt-10" data-box aria-busy="false"></div>
    <p class="dk-m-t10 dk-p-t-8 dk-border-top-1-dashed-border dk-fs-12 dk-muted" data-below>The next section starts here</p>
    <p class="dk-m-t8 dk-fs-13" data-out role="status"></p>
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
        : '<p class="dk-m-0 dk-p-12-0 dk-fs-13">No jackets match your search.</p>';
      box.setAttribute('aria-busy', 'false');
      const moved = below.offsetTop - y0;
      const dir = moved > 0 ? ' down' : moved < 0 ? ' up' : '';
      out.innerHTML = `${skeleton ? `The skeleton showed ${COUNT} cards` : 'The spinner showed no shape'}; ${n ? `${n} results` : 'no results'} arrived. The line below moved <strong class="${moved ? 'dk-bad' : 'dk-ok'}">${Math.abs(moved)} px${dir}</strong>.`;
    }, LOAD_MS);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
