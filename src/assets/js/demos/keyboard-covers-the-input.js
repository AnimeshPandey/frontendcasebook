import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// How far a bar fixed to the bottom of the layout viewport is below the visible edge.
export function coveredBy(layoutHeight, visualHeight, offsetTop) {
  return Math.max(0, layoutHeight - visualHeight - offsetTop);
}

// A pretend phone screen: 8 rows high, of which the keyboard takes the bottom 4.
export function initDemo(root) {
  let open = false;
  let lifted = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-screen]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">A pretend phone screen. Open its keyboard.</p>
        <div class="dk-mt-8">${btn('Open keyboard', 'data-keys', true)}</div>
        <div class="dk-mt-10 dk-border dk-r-8 dk-p-8" data-screen></div>
        <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
      vp.addEventListener('click', (event) => {
        if (!event.target.closest('button[data-keys]')) return;
        open = !open;
        draw(vp);
      });
    }
    const button = vp.querySelector('button[data-keys]');
    button.textContent = open ? 'Close keyboard' : 'Open keyboard';
    button.setAttribute('aria-pressed', String(open));
    const row = (text, cls = '') => `<p class="dk-m-0 dk-p-8 dk-fs-13 ${cls}">${text}</p>`;
    const bar = row('<strong>Message box</strong> · Send', 'dk-border dk-r-8');
    const keys = row('Keyboard: q w e r t y', 'dk-bg-ink dk-r-8 dk-c-bg');
    const chat = [row('Priya: are you close?'), row('You: five minutes'), row('Priya: the door is open')];
    const covered = open && !lifted;
    vp.querySelector('[data-screen]').innerHTML = !open
      ? chat.join('') + bar
      : lifted
        ? chat.slice(-2).join('') + bar + keys
        : chat.join('') + keys;
    vp.querySelector('[data-out]').innerHTML = !open
      ? 'Keyboard closed: the message box is at the bottom.'
      : covered
        ? '<strong class="dk-bad">The message box is under the keyboard.</strong>'
        : '<strong class="dk-ok">The message box sits on the keyboard.</strong>';
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { lifted = false; draw(vp); },
    renderFixed: (vp) => { lifted = true; draw(vp); },
  });
}
