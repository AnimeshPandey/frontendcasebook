import { wireToggleDemo } from './_demo-utils.js';

function buttons(element) {
  element.innerHTML = [1, 2, 3].map((n) => `<button type="button" class="dk-btn" data-n="${n}" aria-pressed="false">${n}</button>`).join(' ');
  element.addEventListener('click', (event) => {
    const chosen = event.target.closest('[data-n]');
    if (!chosen) return;
    element.querySelectorAll('[data-n]').forEach((b) => b.setAttribute('aria-pressed', String(b === chosen)));
    element.choose(chosen.dataset.n);
  });
}

class PlainRating extends HTMLElement {
  connectedCallback() { if (!this.firstChild) buttons(this); }
  choose(value) { this.value = value; }
}

class FormRating extends HTMLElement {
  static formAssociated = true;
  #internals = this.attachInternals();
  connectedCallback() { if (!this.firstChild) buttons(this); }
  choose(value) { this.value = value; this.#internals.setFormValue(value); }
}

if (!customElements.get('case-rating-plain')) {
  customElements.define('case-rating-plain', PlainRating);
  customElements.define('case-rating-form', FormRating);
}

export function initDemo(root) {
  const draw = (vp, tag) => {
    vp.innerHTML = `<form>
        <${tag} name="rating" role="group" aria-label="Rating"></${tag}>
        <input type="hidden" name="order" value="81">
        <button type="submit" class="dk-btn dk-mt-8">Send</button>
      </form>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    vp.querySelector('form').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.target);
      const sent = data.has('rating');
      vp.querySelector('[data-out]').innerHTML = `The form sends <strong class="${sent ? 'dk-ok' : 'dk-bad'}">${new URLSearchParams(data).toString()}</strong>.`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'case-rating-plain'),
    renderFixed: (vp) => draw(vp, 'case-rating-form'),
  });
}
