import { wireToggleDemo } from './_demo-utils.js';

const row = (text) => `<p class="dk-m-0 dk-p-8 dk-border-b">${text}</p>`;

const draw = (vp, own) => {
  vp.innerHTML = `<p class="dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-send>A message arrives</button></p>
    <div class="dk-mt-8 dk-h-180 dk-overflow-y-auto dk-border dk-r-8 dk-fs-13 dk-lh-15" data-screen tabindex="0" role="region" aria-label="Support screen">
      ${row('<strong>Order 1047</strong>: the form you are filling in')}${row('Name')}${row('Address')}
      <div class="dk-h-96 dk-overflow-y-auto dk-bg-surface" data-chat tabindex="0" role="region" aria-label="Chat">
        ${row('Ben: hello')}${row('Ben: are you there?')}${row('Ben: one question')}${row('Ben: about delivery')}
      </div>
      ${row('Phone')}${row('Notes')}${row('Save')}
    </div>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const screen = vp.querySelector('[data-screen]');
  const chat = vp.querySelector('[data-chat]');
  const status = vp.querySelector('[data-state]');
  let n = 0;
  let follow = true; // stop following once the reader scrolls up
  chat.addEventListener('scroll', () => { follow = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 40; });
  vp.querySelector('[data-send]').addEventListener('click', () => {
    n += 1;
    chat.insertAdjacentHTML('beforeend', row(`Ben: message ${n}`));
    const message = chat.lastElementChild;
    if (!own) screen.scrollTop = 0; // start at the top each time, so the jump can be measured
    const before = screen.scrollTop;
    const page = window.scrollY;
    if (!own) message.scrollIntoView({ behavior: 'instant' }); // the default, without smooth
    else if (follow) chat.scrollTop = chat.scrollHeight;
    const moved = Math.round(Math.abs(screen.scrollTop - before));
    const pageMoved = Math.round(Math.abs(window.scrollY - page));
    window.scrollTo({ top: page, behavior: 'instant' }); // put the page you are reading back
    status.textContent = moved
      ? `The form scrolled ${moved}px away${pageMoved ? `, and this page moved ${pageMoved}px (the demo put it back)` : ''}.`
      : !own || follow ? 'Only the chat scrolled. The form stayed put.' : 'You are reading older messages, so nothing moved.';
    status.className = moved ? 'dk-bad' : 'dk-ok';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
