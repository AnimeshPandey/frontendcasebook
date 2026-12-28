import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A short version of how a browser names a link: its label, else its text and image alt.
export function nameOf(link) {
  const label = link.getAttribute('aria-label');
  if (label) return label.trim();
  const walk = (node) => {
    if (node.nodeType === 3) return node.textContent;
    if (node.getAttribute('aria-hidden') === 'true') return '';
    if (node.tagName === 'IMG') return node.getAttribute('alt') || '';
    return [...node.childNodes].map(walk).join('');
  };
  return walk(link).replace(/\s+/g, ' ').trim();
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const icon = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="17" cy="20" r="1"/></svg>';
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13">Shop header</p>
      <nav class="dk-flex dk-wrap dk-gap-8 dk-mt-8" data-nav>
        <a class="dk-min-h-44 dk-p-8" href="#cart" ${fixed ? 'aria-label="Cart, 2 items"' : ''}>${icon}</a>
        <a class="dk-min-h-44 dk-p-8" href="#account"><img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24'%3E%3Ccircle cx='12' cy='12' r='9' fill='%23888'/%3E%3C/svg%3E" width="24" height="24" ${fixed ? 'alt="Your account"' : 'alt=""'}></a>
        <a class="dk-min-h-44 dk-p-8" href="#help">Help</a>
      </nav>
      <div class="dk-mt-8">${btn('List the links', 'data-list', true)}</div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    for (const link of vp.querySelectorAll('[data-nav] a')) link.addEventListener('click', (event) => event.preventDefault());
    vp.querySelector('[data-list]').addEventListener('click', () => {
      const names = [...vp.querySelectorAll('[data-nav] a')].map((link) => nameOf(link));
      const unnamed = names.filter((name) => !name).length;
      vp.querySelector('[data-out]').innerHTML = names.map((name) => (name ? name : '(no name)')).join(' · ')
        + (unnamed
          ? `. <strong class="dk-bad">${unnamed} links have no name.</strong>`
          : '. <strong class="dk-ok">Every link says where it goes.</strong>');
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
