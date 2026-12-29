import { wireToggleDemo } from './_demo-utils.js';

const FILES = 'https://files.example.com/photos/8f3a.png';

export function initDemo(root) {
  // The demo applies the browser's rule to the link below and says what a click
  // would do. Nothing is downloaded and nothing navigates.
  const draw = (vp, viaBlob) => {
    const href = viaBlob ? URL.createObjectURL(new Blob(['photo'], { type: 'image/png' })) : FILES;
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The link says <code>download="team.png"</code> and points to:</p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><code data-href></code></p>
      <p class="dk-mt-8 dk-m-0"><button type="button">Click the link</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    vp.querySelector('[data-href]').textContent = href;
    const status = vp.querySelector('[data-state]');
    vp.querySelector('button').addEventListener('click', () => {
      const saves = href.startsWith('blob:') || new URL(href, location.href).origin === location.origin;
      status.textContent = saves ? 'This link would save as team.png.' : 'This link would open the photo. The download name is ignored.';
      status.className = saves ? 'dk-ok' : 'dk-bad';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
