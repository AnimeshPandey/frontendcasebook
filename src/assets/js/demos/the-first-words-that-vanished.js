import { wireToggleDemo } from './_demo-utils.js';

const TYPED = 'Hi Sam, can we move';
let count = 0;

export function initDemo(root) {
  // A small stand in for a controlled text box: the app keeps its own copy and
  // writes that copy into the box every time it draws again.
  const draw = (vp, adopt) => {
    count += 1;
    const id = `first-words-${count}`;
    vp.innerHTML = `<label class="dk-m-0 dk-fs-13 dk-lh-15" for="${id}">Message, typed before the app arrived</label>
      <textarea id="${id}" class="dk-w-full dk-mt-8" rows="2"></textarea>
      <p class="dk-mt-8 dk-m-0"><button type="button" data-start>1. The app starts</button> <button type="button" data-update disabled>2. The form draws again</button></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const box = vp.querySelector('textarea');
    const status = vp.querySelector('[data-state]');
    const update = vp.querySelector('[data-update]');
    box.value = TYPED;
    let state = null;
    const say = (text, ok) => {
      status.textContent = text;
      status.className = ok ? 'dk-ok' : 'dk-bad';
    };
    box.addEventListener('input', () => {
      if (state !== null) state = box.value;
    });
    vp.querySelector('[data-start]').addEventListener('click', () => {
      state = adopt ? box.value : '';
      update.disabled = false;
      say(state === box.value ? 'The app copied what was in the box.' : 'The box still shows your words, but the app thinks it is empty.', state === box.value);
    });
    update.addEventListener('click', () => {
      box.value = state;
      say(state ? 'Drawn again. The words are still there.' : 'Drawn again. The words are gone.', Boolean(state));
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
