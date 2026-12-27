import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// A first visit, before the reader has done anything on the site: only muted playback may start by itself.
export function mayAutoplay({ muted, interacted }) {
  return interacted || muted;
}

export function initDemo(root) {
  let fixed = false;
  let sound = false;

  const draw = (vp) => {
    const muted = fixed && !sound;
    const playing = sound || mayAutoplay({ muted, interacted: false });
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">A first visit to a landing page with an intro video that has sound.</p>
      <p class="dk-mt-8 dk-p-8 dk-border dk-r-8 dk-text-center">${playing ? `▶ Playing${muted ? ', muted' : ', with sound'}` : '■ A still, black box'}</p>
      ${fixed && !sound ? `<div class="dk-mt-8">${btn('Turn sound on', 'data-sound', true)}</div>` : ''}
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status">${playing
        ? `<strong class="dk-ok">${muted ? 'Allowed: a muted video may start by itself.' : 'Allowed: the reader asked for sound.'}</strong>`
        : '<strong class="dk-bad">NotAllowedError: play() was refused.</strong> Nothing on screen says why.'}</p>`;
    vp.querySelector('[data-sound]')?.addEventListener('click', () => { sound = true; draw(vp); });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { fixed = false; sound = false; draw(vp); },
    renderFixed: (vp) => { fixed = true; sound = false; draw(vp); },
  });
}
