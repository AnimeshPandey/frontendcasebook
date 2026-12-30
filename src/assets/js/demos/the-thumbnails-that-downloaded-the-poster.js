import { wireToggleDemo } from './_demo-utils.js';

const WIDTHS = [240, 800, 1600];
// A browser may reuse a larger file it already holds, so every drawing gets addresses of its own.
let run = Math.floor(Math.random() * 1e9);

// Three real files for one picture.
const file = (width, which) => `${new URL(`../../img/demo-thumbs/kettle-${width}.svg`, import.meta.url)}?p=${which}&r=${run}`;

const draw = (vp, sized) => {
  run += 1;
  const image = (which, name) => `<img class="dk-block dk-r-8" width="96" height="64" alt="${name}" ${sized ? 'sizes="96px" ' : ''}srcset="${WIDTHS.map((w) => `${file(w, which)} ${w}w`).join(', ')}" src="${file(240, which)}">`;
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Three thumbnails, each 96 px wide on screen, each with files 240, 800 and 1600 px wide. Your browser chooses one.</p>
    <p class="dk-flex dk-wrap dk-gap-8 dk-mt-8 dk-m-0">${image(1, 'First thumbnail')}${image(2, 'Second thumbnail')}${image(3, 'Third thumbnail')}</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-ask>Which files did it choose?</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-ask]').addEventListener('click', () => {
    const chosen = [...vp.querySelectorAll('img')].map((img) => Number((img.currentSrc.match(/kettle-(\d+)\.svg/) || [])[1]));
    if (chosen.some((w) => !w)) {
      status.textContent = 'Still loading. Press again.';
      return;
    }
    // The smallest file that is still sharp on this screen.
    const best = WIDTHS.find((w) => w >= 96 * window.devicePixelRatio) || WIDTHS[WIDTHS.length - 1];
    const largest = Math.max(...chosen);
    const verdict = largest > best
      ? `A ${best} px file would be sharp here, so the ${largest} px one has ${Math.round((largest / best) ** 2)} times the pixels needed.`
      : `The smallest file that is sharp here is ${best} px.`;
    status.textContent = `Chosen widths: ${chosen.join(', ')} px. ${verdict}`;
    status.className = largest > best ? 'dk-bad' : 'dk-ok';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
