import { wireToggleDemo } from './_demo-utils.js';

const SAMPLE = 'tidal-Copper-41-lantern-Moss';

const draw = (vp, blocks) => {
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A sign in field. Paste into it with your keyboard, or press the button, which sends a paste event and fills the field only if nothing cancels it, as a browser does.</p>
    <label class="dk-block dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Password <input type="password" class="dk-p-8 dk-border dk-r-8 dk-max-w-full" data-field autocomplete="current-password"></label>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-paste>Paste a sample password</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>The field is empty.</strong></p>`;
  const field = vp.querySelector('[data-field]');
  const status = vp.querySelector('[data-state]');
  const say = (text, good) => {
    status.textContent = text;
    status.className = good ? 'dk-ok' : 'dk-bad';
  };
  if (blocks) field.addEventListener('paste', (event) => event.preventDefault());
  field.addEventListener('paste', (event) => {
    if (event.defaultPrevented) say('Your paste was cancelled. The field is as it was.', false);
  });
  field.addEventListener('input', () => say(`The field holds ${field.value.length} characters.`, true));
  vp.querySelector('[data-paste]').addEventListener('click', () => {
    const allowed = field.dispatchEvent(new Event('paste', { bubbles: true, cancelable: true }));
    if (!allowed) return;
    field.value = SAMPLE;
    say(`Pasted. The field holds ${field.value.length} characters.`, true);
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, true),
    renderFixed: (vp) => draw(vp, false),
  });
}
