import { wireToggleDemo } from './_demo-utils.js';

class Cart {
  constructor(items, note = '') {
    this.items = items;
    this.note = note;
  }

  total() {
    return this.items.reduce((sum, price) => sum + price, 0);
  }

  withNote(note) {
    return new Cart(this.items, note);
  }
}

export function initDemo(root) {
  const draw = (vp, keepClass) => {
    let cart = new Cart([40, 2]);
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Total: <strong data-total>${cart.total()}</strong></p>
      <button type="button" class="dk-btn dk-mt-8" data-add>Add gift note</button>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Note: <span data-note>none</span></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Ready</strong></p>`;
    const state = vp.querySelector('[data-state]');
    vp.querySelector('[data-add]').addEventListener('click', () => {
      cart = keepClass ? cart.withNote('Happy birthday') : { ...cart, note: 'Happy birthday' };
      vp.querySelector('[data-note]').textContent = cart.note;
      try {
        vp.querySelector('[data-total]').textContent = String(cart.total());
        state.textContent = 'The total still works';
        state.className = 'dk-ok';
      } catch (error) {
        vp.querySelector('[data-total]').textContent = 'unknown';
        state.textContent = `${error.name}: total is not a function`;
        state.className = 'dk-bad';
      }
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
