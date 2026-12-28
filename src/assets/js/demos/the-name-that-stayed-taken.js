import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

const TAKEN = 'admin';

export function check(input) {
  input.setCustomValidity(input.value.trim().toLowerCase() === TAKEN ? 'That name is taken.' : '');
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <form><label class="dk-fs-13" for="name-${fixed}">Pick a user name</label>
      <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8"><input type="text" id="name-${fixed}" value="admin" data-name autocomplete="off">${btn('Create', 'data-create', true)}</div></form>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" role="status" data-out></p>`;
    vp.querySelector('[data-create]').type = 'submit';
    const form = vp.querySelector('form');
    const input = vp.querySelector('[data-name]');
    const out = vp.querySelector('[data-out]');

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      check(input);
      out.textContent = input.checkValidity() ? `Created ${input.value}.` : input.validationMessage;
    });
    // The browser fires this instead of submit while a field is invalid.
    input.addEventListener('invalid', (event) => {
      event.preventDefault();
      out.textContent = `Not sent. The form still says: ${input.validationMessage}`;
    });
    if (fixed) input.addEventListener('input', () => check(input));
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
