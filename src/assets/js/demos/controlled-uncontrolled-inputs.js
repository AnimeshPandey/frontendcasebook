import { wireToggleDemo, PRM } from './_demo-utils.js';

const LOADED_NAME = 'Jordan Rivera';

function renderBroken(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✗ No value attribute until data loads, uncontrolled, then forced controlled mid-flight.</p>
      <label class="dk-fs-12 dk-muted dk-block dk-mb-4">Name</label>
      <input class="dk-w-full dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-border-box" id="cui-input-broken" type="text" placeholder="Type now" />
      <button class="dk-btn dk-btn--primary dk-mt-10" id="cui-load-broken">▶ Load profile (simulate fetch)</button>
      <p class="dk-fs-12 dk-muted dk-mt-10 dk-min-h-34" id="cui-status-broken">Try typing your own name now, before clicking load.</p>
    </div>`;

  const input = vp.querySelector('#cui-input-broken');
  const btn = vp.querySelector('#cui-load-broken');
  const status = vp.querySelector('#cui-status-broken');

  btn.addEventListener('click', () => {
    btn.disabled = true;
    const typedBefore = input.value;
    status.textContent = 'Fetching profile…';
    const delay = PRM ? 0 : 900;
    setTimeout(() => {
      // Mimic React: value prop flips from undefined to a real string,
      // and the DOM node gets forcibly reconciled to it.
      input.value = LOADED_NAME;
      // Built with textContent (not innerHTML) since typedBefore is raw
      // user-typed input reflected back into the page.
      status.textContent = typedBefore
        ? `Warning: A component is changing an uncontrolled input to be controlled. Your typed text ("${typedBefore}") was overwritten: nothing was tracking it as state.`
        : `Warning: A component is changing an uncontrolled input to be controlled (value went from undefined to "${LOADED_NAME}").`;
      btn.disabled = false;
    }, delay);
  });
}

function renderFixed(vp) {
  vp.innerHTML = `
    <div class="dk-p-14-16">
      <p class="dk-fs-11 dk-faint dk-m-b10">✓ value defaults to '' on the very first render, controlled from the start, never flips.</p>
      <label class="dk-fs-12 dk-muted dk-block dk-mb-4">Name</label>
      <input class="dk-w-full dk-p-8-10 dk-r-6 dk-border dk-bg dk-ink dk-fs-13 dk-border-box" id="cui-input-fixed" type="text" value="" placeholder="Type now" />
      <button class="dk-btn dk-btn--primary dk-mt-10" id="cui-load-fixed">▶ Load profile (simulate fetch)</button>
      <p class="dk-fs-12 dk-muted dk-mt-10 dk-min-h-34" id="cui-status-fixed">Try typing your own name now, before clicking load.</p>
    </div>`;

  const input = vp.querySelector('#cui-input-fixed');
  const btn = vp.querySelector('#cui-load-fixed');
  const status = vp.querySelector('#cui-status-fixed');
  let userEdited = false;

  input.addEventListener('input', () => {
    userEdited = true;
  });

  btn.addEventListener('click', () => {
    btn.disabled = true;
    status.textContent = 'Fetching profile…';
    const delay = PRM ? 0 : 900;
    setTimeout(() => {
      if (userEdited) {
        status.textContent = `Profile loaded: kept your typed value ("${input.value}"). value was controlled state the whole time, so nothing overwrote it unexpectedly.`;
      } else {
        input.value = LOADED_NAME;
        status.textContent = `Profile loaded: value was already a controlled string ('') on every render, so this is a normal state update. No warning.`;
      }
      btn.disabled = false;
    }, delay);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken,
    renderFixed,
  });
}
