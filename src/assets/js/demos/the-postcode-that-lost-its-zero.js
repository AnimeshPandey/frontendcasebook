import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, asText) => {
  vp.innerHTML = `<form class="dk-fs-13 dk-lh-15">
      <p class="dk-m-0"><label>ZIP code <input name="zip" inputmode="numeric" autocomplete="off" value="02134"></label></p>
      <p class="dk-mt-8 dk-m-0"><button class="dk-btn dk-btn--primary">Save address</button></p>
    </form>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Sent to the server: <code data-sent>nothing yet</code></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const form = vp.querySelector('form');
  const sent = vp.querySelector('[data-sent]');
  const status = vp.querySelector('[data-state]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = new FormData(form).get('zip').trim();
    const zip = asText ? typed : Number(typed);
    if (asText && !/^\d{5}(-\d{4})?$/.test(zip)) {
      sent.textContent = 'nothing';
      status.textContent = 'Enter a ZIP code like 02134.';
      status.className = 'dk-warn';
      return;
    }
    sent.textContent = JSON.stringify({ zip });
    const lost = String(zip) !== typed;
    status.textContent = lost ? `The label will say ${zip}. You typed ${typed}.` : `The label will say ${zip}.`;
    status.className = lost ? 'dk-bad' : 'dk-ok';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
