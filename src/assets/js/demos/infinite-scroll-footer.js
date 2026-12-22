import { wireToggleDemo } from './_demo-utils.js';

const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TOTAL = 480;
const PAGE = 12;
const ITEMS = ['Oak desk', 'Floor lamp', 'Wool rug', 'Bookshelf', 'Armchair', 'Side table'];
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let loaded = PAGE;
  let tries = 0;
  vp.innerHTML = `
    <div class="dk-flex dk-gap-8 dk-wrap">
      <button class="dk-btn" type="button" data-footer>Scroll to the footer</button>
      <button class="dk-btn" type="button" data-open>Open the last item, then Back</button>
    </div>
    <div class="dk-mt-6 dk-fs-12">URL: <code data-url></code></div>
    <div data-scroll tabindex="0" aria-label="Search results, scrollable" style="margin-top:6px;height:260px;overflow:auto;overflow-anchor:none;border:1px solid var(--casebook-border);border-radius:8px;">
      <ol class="dk-list-none dk-m-0 dk-p-0" data-list></ol>
      <div class="dk-p-8" data-more></div>
      <footer class="dk-p-10 dk-border-t dk-fs-12" data-foot>Footer: <a href="#returns" onclick="return false">Returns</a> · <a href="#contact" onclick="return false">Contact</a> · <a href="#careers" onclick="return false">Careers</a></footer>
    </div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  const scroller = $('[data-scroll]');
  const out = $('[data-out]');
  const page = () => Math.ceil(loaded / PAGE);

  const draw = () => {
    const list = $('[data-list]');
    for (let i = list.children.length; i < loaded; i++) {
      list.insertAdjacentHTML('beforeend', `<li class="dk-p-8-10 dk-border-b dk-fs-13" data-n="${i + 1}">${i + 1}. ${ITEMS[i % ITEMS.length]}</li>`);
    }
    while (list.children.length > loaded) list.lastChild.remove();
    $('[data-url]').textContent = fixed ? `/search?q=home&page=${page()}` : '/search?q=home';
    $('[data-more]').innerHTML = fixed && loaded < TOTAL
      ? `<button type="button" data-load style="${BTN}width:100%;">Load more (showing ${loaded} of ${TOTAL})</button>`
      : '<span data-sentinel style="display:block;height:1px;"></span>';
    $('[data-load]')?.addEventListener('click', () => { loaded = Math.min(TOTAL, loaded + PAGE); draw(); });
  };
  draw();

  if (!fixed) {
    new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && loaded < TOTAL) { loaded += PAGE; draw(); }
    }, { root: scroller }).observe($('[data-more]'));
  }

  const footerVisible = () => {
    const f = $('[data-foot]').getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    return f.top < s.bottom && f.bottom > s.top;
  };

  $('[data-footer]').addEventListener('click', async () => {
    tries += 1;
    scroller.scrollTop = scroller.scrollHeight;
    await frame();
    await frame();
    out.innerHTML = footerVisible()
      ? `<strong class="dk-ok">Footer reached</strong> on attempt ${tries}. ${loaded} items on the page.`
      : `<strong class="dk-bad">Attempt ${tries}: the footer moved away again.</strong> Reaching the bottom loaded ${PAGE} more, so ${loaded} items are on the page now.`;
  });

  $('[data-open]').addEventListener('click', async () => {
    const was = loaded;
    if (!fixed) { loaded = PAGE; draw(); scroller.scrollTop = 0; }
    else {
      draw();
      const li = $(`[data-n="${was}"]`);
      scroller.scrollTop = li.offsetTop - scroller.clientHeight / 2;
    }
    await frame();
    out.innerHTML = fixed
      ? `<strong class="dk-ok">Back to item ${was}.</strong> The URL held page=${page()}, so the list rebuilt the same ${loaded} items and scrolled to the one you opened.`
      : `<strong class="dk-bad">Back at the top, with ${PAGE} items.</strong> You had opened item ${was}, and nothing in the URL remembered how far you had scrolled.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
