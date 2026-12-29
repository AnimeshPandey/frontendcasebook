import { wireToggleDemo } from './_demo-utils.js';

const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 40'%3E%3Crect width='64' height='40' fill='silver'/%3E%3Cpath d='M20 12h20l4 20H18z' fill='gray'/%3E%3C/svg%3E";

// The name of a link built from text and images: the text, plus each image's alt.
const nameOf = (link) => [...link.childNodes]
  .map((node) => (node.nodeName === 'IMG' ? node.alt : node.textContent))
  .join(' ').replace(/\s+/g, ' ').trim();

const draw = (vp, oneLink) => {
  const image = `<img src="${PICTURE}" alt="" width="128" height="80" class="dk-block">`;
  const card = oneLink
    ? `<a href="#kettle">${image}<span>Steel kettle</span></a>`
    : `<a href="#kettle" class="dk-inline-block">${image}</a><br><a href="#kettle">Steel kettle</a>`;
  vp.innerHTML = `<div class="dk-border dk-r-8 dk-p-12 dk-fs-13 dk-lh-15" data-card>${card}</div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-list>List the links</button></p>
    <ol class="dk-mt-8 dk-fs-13 dk-lh-15" data-links aria-label="Links on the card"></ol>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const box = vp.querySelector('[data-card]');
  const list = vp.querySelector('[data-links]');
  const status = vp.querySelector('[data-state]');
  box.addEventListener('click', (event) => event.preventDefault());
  vp.querySelector('[data-list]').addEventListener('click', () => {
    const names = [...box.querySelectorAll('a')].map(nameOf);
    list.innerHTML = names.map((name) => `<li>${name || '(no name)'}</li>`).join('');
    const empty = names.filter((name) => !name).length;
    status.textContent = empty
      ? `${names.length} links, ${empty} with no name.`
      : `${names.length} link, named ${names[0]}.`;
    status.className = empty ? 'dk-bad' : 'dk-ok';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
