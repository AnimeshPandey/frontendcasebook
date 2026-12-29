import { wireToggleDemo } from './_demo-utils.js';

const CITIES = ['Lisbon', 'Lima', 'Lille'];

const draw = (vp, holds) => {
  vp.innerHTML = `<div data-control class="dk-fs-13 dk-lh-15">
      <label>City <input name="city" autocomplete="off"></label>
      <ul class="dk-mt-8 dk-m-0 dk-list-none dk-p-0" data-list aria-label="Suggestions" hidden>${CITIES.map(
        (city) => `<li><button type="button" class="dk-btn dk-mt-4">${city}</button></li>`,
      ).join('')}</ul>
    </div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn" data-next>Next</button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Click the City field, then pick a city.</strong></p>`;
  const control = vp.querySelector('[data-control]');
  const field = vp.querySelector('input');
  const list = vp.querySelector('[data-list]');
  const status = vp.querySelector('[data-state]');
  const say = (text, tone) => {
    status.textContent = text;
    status.className = tone;
  };
  let chosen = false;
  field.addEventListener('focus', () => {
    list.hidden = chosen;
    chosen = false;
  });
  field.addEventListener('input', () => {
    list.hidden = false;
  });
  list.addEventListener('click', (event) => {
    const option = event.target.closest('button');
    if (!option) return;
    field.value = option.textContent;
    if (document.activeElement !== field) {
      chosen = true;
      field.focus();
    }
    list.hidden = true;
    say(`Chosen: ${option.textContent}.`, 'dk-ok');
  });
  const closed = () => {
    if (!list.hidden && !field.value) say('The list closed before your choice arrived.', 'dk-bad');
    list.hidden = true;
  };
  if (holds) {
    list.addEventListener('mousedown', (event) => event.preventDefault());
    control.addEventListener('focusout', (event) => {
      if (!control.contains(event.relatedTarget)) list.hidden = true;
    });
    control.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      // Do not leave focus on a button that is about to be hidden.
      if (document.activeElement !== field) {
        chosen = true;
        field.focus();
      }
      list.hidden = true;
    });
  } else {
    field.addEventListener('blur', closed);
  }
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
