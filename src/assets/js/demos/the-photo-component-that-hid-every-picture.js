import { wireToggleDemo } from './_demo-utils.js';

const PICTURE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 30'%3E%3Crect width='40' height='30' fill='silver'/%3E%3Ccircle cx='20' cy='15' r='8' fill='gray'/%3E%3C/svg%3E";

// The two versions of the component differ by one default.
const PhotoWithDefault = ({ alt = '' }) =>
  `<img src="${PICTURE}" width="80" height="60" alt="${alt}">`;
const PhotoWithout = ({ alt }) =>
  `<img src="${PICTURE}" width="80" height="60"${alt === undefined ? '' : ` alt="${alt}"`}>`;

const draw = (vp, Photo) => {
  // Only the first call passes a description, as in the story.
  const calls = [{ alt: 'Steel kettle' }, {}, {}];
  vp.innerHTML = `<div class="dk-flex dk-gap-8 dk-wrap" data-photos>${calls.map(Photo).join('')}</div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-check>Run the check</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const status = vp.querySelector('[data-state]');
  vp.querySelector('[data-check]').addEventListener('click', () => {
    const photos = [...vp.querySelectorAll('[data-photos] img')];
    // The rule checkers apply: the attribute has to be there. Empty counts as there.
    const reported = photos.filter((photo) => !photo.hasAttribute('alt')).length;
    const hidden = photos.filter((photo) => photo.getAttribute('alt') === '').length;
    status.textContent = reported
      ? `The check reports ${reported} photos with no alt.`
      : `The check passes. ${hidden} of ${photos.length} photos are hidden from screen readers.`;
    status.className = reported ? 'dk-ok' : 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, PhotoWithDefault),
    renderFixed: (vp) => draw(vp, PhotoWithout),
  });
}
