import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, padded) => {
  vp.innerHTML = `<div data-box class="dk-border dk-r-8 dk-overflow-auto dk-h-200 dk-fs-13 dk-lh-15 dk-relative">
      <div data-bar class="dk-position-sticky dk-top-0 dk-bg-surface-2 dk-border-b dk-p-12 dk-h-56 dk-border-box"><strong>Your orders</strong></div>
      ${Array.from({ length: 12 }, (_, i) => `<p class="dk-m-0 dk-p-8-12"><a href="#order-${i}">Order ${1001 + i}</a></p>`).join('')}
    </div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn" data-up>Move focus up one</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Focus the last order, then move up.</strong></p>`;
  const box = vp.querySelector('[data-box]');
  const bar = vp.querySelector('[data-bar]');
  const status = vp.querySelector('[data-state]');
  const links = [...box.querySelectorAll('a')];
  // The height of the bar: the part of the box that is not for reading.
  if (padded) box.style.scrollPaddingTop = `${bar.offsetHeight}px`;
  let current = links.length - 1;
  const report = () => {
    const link = links[current];
    const covered = link.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 2;
    status.textContent = `${link.textContent} has focus${covered ? ', under the header.' : ' and can be seen.'}`;
    status.className = covered ? 'dk-bad' : 'dk-ok';
  };
  box.addEventListener('click', (event) => event.preventDefault());
  box.addEventListener('focusin', (event) => {
    current = Math.max(0, links.indexOf(event.target));
    // The browser scrolls after focus moves.
    requestAnimationFrame(report);
  });
  vp.querySelector('[data-up]').addEventListener('click', () => {
    current = current > 0 ? current - 1 : links.length - 1;
    // focus() scrolls by the same rule as Tab: only if the link is out of view.
    links[current].focus();
    requestAnimationFrame(report);
  });
  box.scrollTop = box.scrollHeight;
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
