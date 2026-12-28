import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export function initDemo(root) {
  let observer;
  const draw = (vp, fixed) => {
    observer?.disconnect();
    vp.innerHTML = `
      <div class="dk-h-200 dk-overflow-auto dk-border dk-p-8" data-box tabindex="0" role="region" aria-label="Page with a long article">
        <p class="dk-h-230">Intro</p>
        <div class="dk-h-620 dk-border-2-solid-border dk-p-8" data-article>The long article starts here.</div>
        <p class="dk-m-0" data-end>End of the article.</p>
        <p class="dk-h-230">Footer</p>
      </div>
      <div class="dk-mt-8">${btn('Read to the end', 'data-read', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Not counted yet.</p>`;
    const box = vp.querySelector('[data-box]');
    const out = vp.querySelector('[data-out]');
    let seen = false;
    observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => (fixed ? e.isIntersecting : e.intersectionRatio >= 0.5))) {
        seen = true;
        out.innerHTML = '<strong class="dk-ok">Counted as read.</strong>';
      }
    }, fixed ? { root: box } : { root: box, threshold: 0.5 });
    observer.observe(vp.querySelector(fixed ? '[data-end]' : '[data-article]'));
    vp.querySelector('[data-read]').addEventListener('click', () => {
      let y = 0;
      const step = () => {
        y += 60;
        box.scrollTop = y;
        if (y < box.scrollHeight - box.clientHeight) setTimeout(step, 30);
        else setTimeout(() => { if (!seen) out.innerHTML = 'You scrolled past all of it. <strong class="dk-bad">Never counted.</strong>'; }, 80);
      };
      step();
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
