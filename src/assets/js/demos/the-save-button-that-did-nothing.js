import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, opens) => {
  vp.innerHTML = `<form class="dk-fs-13 dk-lh-15">
      <p class="dk-m-0"><button type="button" class="dk-btn" data-section aria-expanded="false">Billing address</button></p>
      <p class="dk-mt-8 dk-m-0" data-billing hidden><label>Postcode <input name="postcode" required autocomplete="off"></label></p>
      <p class="dk-mt-8 dk-m-0"><label>Display name <input name="name" value="Meera" autocomplete="off"></label></p>
      <p class="dk-mt-8 dk-m-0"><button class="dk-btn dk-btn--primary">Save</button></p>
    </form>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const form = vp.querySelector('form');
  const section = vp.querySelector('[data-section]');
  const billing = vp.querySelector('[data-billing]');
  const status = vp.querySelector('[data-state]');
  const show = (open) => {
    billing.hidden = !open;
    section.setAttribute('aria-expanded', String(open));
  };
  const say = (text, tone) => {
    status.textContent = text;
    status.className = tone;
  };
  section.addEventListener('click', () => show(billing.hidden));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    say('Saved.', 'dk-ok');
  });
  // invalid does not bubble, so the form listens while the event is on its way down.
  form.addEventListener('invalid', () => {
    if (opens && billing.hidden) {
      show(true);
      say('The section opened, so the browser can point at the empty postcode.', 'dk-warn');
    } else if (billing.hidden) {
      say('Nothing was sent. The browser is stuck on a postcode field you cannot see.', 'dk-bad');
    } else {
      say('Nothing was sent. The postcode is empty.', 'dk-warn');
    }
  }, true);
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
