import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Nothing happens until 700ms after you stop typing.</p>
<input class="dk-w-full dk-p-8-10 dk-border dk-r-6 dk-fs-13" id="cbk-in" type="text" aria-label="Search" placeholder="Type here…">
<p class="dk-mt-8 dk-fs-12 dk-muted dk-min-h-1-2em" id="cbk-out"></p></div>`;
      const input = vp.querySelector('#cbk-in');
      const out = vp.querySelector('#cbk-out');
      let t;
      input.addEventListener('input', () => {
        clearTimeout(t);
        out.textContent = '';
        t = setTimeout(() => { out.textContent = input.value ? 'Results for "' + input.value + '"' : ''; }, 700);
      });
    },
    renderFixed(vp) {
      vp.innerHTML = `<div class="dk-p-16">
<p class="dk-fs-11 dk-faint dk-m-b8">Every key is echoed at once. Results come 200ms after you stop.</p>
<input class="dk-w-full dk-p-8-10 dk-border dk-r-6 dk-fs-13" id="cbk-in" type="text" aria-label="Search" placeholder="Type here…">
<p class="dk-mt-6 dk-fs-12 dk-ink" id="cbk-echo"></p>
<p class="dk-mt-4 dk-fs-11 dk-faint dk-min-h-1-2em" id="cbk-out"></p></div>`;
      const input = vp.querySelector('#cbk-in');
      const echo = vp.querySelector('#cbk-echo');
      const out = vp.querySelector('#cbk-out');
      let t;
      input.addEventListener('input', () => {
        echo.textContent = input.value ? 'You typed: ' + input.value : '';
        clearTimeout(t);
        out.textContent = 'Searching…';
        t = setTimeout(() => { out.textContent = input.value ? 'Results for "' + input.value + '"' : ''; }, 200);
      });
    },
  });
}
