import { wireToggleDemo } from './_demo-utils.js';

// What the reader sees first and after the scripts, for a reader who saved dark.
export function frames(early) {
  return early ? ['dark', 'dark'] : ['light', 'dark'];
}

export function initDemo(root) {
  const draw = (vp, early) => {
    const [first, then] = frames(early);
    const frame = (theme, caption) => `<figure class="dk-m-0 dk-flex-1 dk-min-w-0"><span class="tsw" data-theme="${theme}" aria-hidden="true"><b>Aa</b><i></i></span><figcaption class="dk-mt-8 dk-fs-13 dk-lh-15">${caption}: <strong>${theme}</strong></figcaption></figure>`;
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">This reader chose dark last week. These are the two moments of their next visit.</p>
      <div class="dk-flex dk-gap-8 dk-mt-8">${frame(first, 'First paint')}${frame(then, 'After the app starts')}</div>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status">${early
        ? 'A small script in the head set the theme before anything was painted.'
        : 'A white flash: the theme was applied by a script that ran after the first paint.'}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
