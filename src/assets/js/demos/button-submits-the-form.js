import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    // The broken button is written out by hand: the bug is the missing type.
    const show = fixed
      ? btn('Show password', 'data-show', true)
      : '<button class="dk-btn dk-btn--primary" data-show>Show password</button>';
    vp.innerHTML = `
      <form novalidate>
        <label class="dk-block dk-fs-13" for="cbk-signin-password">Password</label>
        <input class="dk-w-full dk-border-box dk-fs-16 dk-p-8-10 dk-border dk-r-8 dk-bg dk-ink" id="cbk-signin-password" type="password" value="not-a-real-one" autocomplete="off">
        <div class="dk-mt-10">${show}</div>
        <div class="dk-mt-8">${btn('Sign in', 'data-go type="submit"', true)}</div>
      </form>
      <p class="dk-mt-10 dk-fs-13 dk-lh-15" role="status" data-out>Press Enter in the password box, or press "Show password".</p>`;
    const form = vp.querySelector('form');
    const password = vp.querySelector('#cbk-signin-password');
    let shown = false;
    vp.querySelector('button[data-show]').addEventListener('click', () => {
      shown = !shown;
      password.type = shown ? 'text' : 'password';
      if (fixed) vp.querySelector('[data-out]').innerHTML = `<strong class="dk-ok">Password ${shown ? 'shown' : 'hidden'}. Nothing was sent.</strong>`;
    });
    form.addEventListener('submit', (event) => {
      // The demo keeps you on the page. Without this line the browser would load a new one.
      event.preventDefault();
      const out = vp.querySelector('[data-out]');
      out.innerHTML = event.submitter?.hasAttribute('data-show')
        ? `<strong class="dk-bad">The form was sent by "Show password"${shown ? ', and your password is on screen' : ''}.</strong>`
        : '<strong class="dk-ok">Signed in: the form was sent by "Sign in".</strong>';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
