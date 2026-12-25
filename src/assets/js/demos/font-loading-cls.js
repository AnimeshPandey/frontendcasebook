import { wireToggleDemo } from './_demo-utils.js';

const FONT = '/assets/fonts/plus-jakarta-sans-latin.woff2';
const LATE = 1500;
const RULE = `@font-face {
  font-family: 'Demo Fallback';
  src: local('Arial'), local('Liberation Sans'), local('Roboto');
  size-adjust: 106.1%;
  ascent-override: 97.9%;
  descent-override: 20.9%;
  line-gap-override: 0%;
}`;

export function initDemo(root) {
  const style = document.createElement('style');
  style.textContent = RULE;
  root.append(style);
  let face = null;
  let timer = 0;

  function render(vp, fixed) {
    clearTimeout(timer);
    if (face) document.fonts.delete(face);
    const stack = fixed ? "'Demo Brand','Demo Fallback',Arial,sans-serif" : "'Demo Brand',Arial,sans-serif";
    vp.innerHTML = `<div class="dk-p-14-12">
      <button class="dk-btn" type="button" data-run>Load the page</button>
      <div class="dk-relative dk-border-box dk-w-226 dk-min-h-226 dk-m-12-0 dk-p-12 dk-border dk-r-8 dk-bg dk-ink" data-card>
        <p class="dk-m-b8 dk-fs-24 dk-lh-1-25" data-title style="font-family:${stack};">Lightweight jacket with deep hood</p>
        <p class="dk-m-b12 dk-fs-14">£120</p>
        <span class="dk-block dk-border-box dk-h-44 dk-p-11 dk-r-7 dk-bg-accent dk-on-accent dk-fs-14 dk-lh-22 dk-text-center" data-cart>Add to cart</span>
        <span class="dk-absolute dk-left-12 dk-right-12 dk-border-box dk-h-44 dk-border-2-dashed-ink dk-r-7" data-was hidden></span>
      </div>
      <p class="dk-m-0 dk-min-h-4-5em dk-fs-14 dk-lh-15 dk-ink" data-say role="status">The web font arrives 1.5 seconds late, like on a slow connection. Watch the button.</p>
    </div>`;
    const $ = (sel) => vp.querySelector(sel);

    $('[data-run]').addEventListener('click', async () => {
      clearTimeout(timer);
      if (face) document.fonts.delete(face);
      $('[data-was]').hidden = true;
      $('[data-say]').textContent = 'The headline is in the fallback font. The web font is on its way.';
      const next = new FontFace('Demo Brand', `url(${FONT})`);
      face = next;
      try { await next.load(); } catch {
        $('[data-say]').textContent = 'The font file did not load, so the page keeps the fallback.';
        return;
      }
      if (face !== next || !vp.contains($('[data-cart]'))) return;
      timer = setTimeout(() => {
        const cart = $('[data-cart]');
        const before = cart.offsetTop;
        document.fonts.add(next);
        const moved = Math.round(cart.offsetTop - before);
        $('[data-was]').style.top = `${before}px`;
        $('[data-was]').hidden = moved === 0;
        $('[data-say]').innerHTML = moved === 0
          ? '<strong>The button moved 0 px.</strong> The letters changed shape, and every line stayed where it was.'
          : `<strong>The button moved ${Math.abs(moved)} px.</strong> The dashed box is where it was when you aimed for it.`;
      }, LATE);
    });
  }

  wireToggleDemo(root, { renderBroken: (vp) => render(vp, false), renderFixed: (vp) => render(vp, true), defaultState: 'broken' });
}
