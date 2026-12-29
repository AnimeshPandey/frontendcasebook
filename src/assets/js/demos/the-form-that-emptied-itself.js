import { wireToggleDemo } from './_demo-utils.js';

// Plain DOM doing what React does after a form action that did not throw: form.reset().
const draw = (vp, keep) => {
  vp.innerHTML = `<form class="dk-fs-13 dk-lh-15">
      <p class="dk-m-0"><label>Name <input name="name" autocomplete="off"></label></p>
      <p class="dk-mt-8 dk-m-0"><label>Email <input name="email" autocomplete="off" inputmode="email"></label></p>
      <p class="dk-mt-8 dk-m-0"><button class="dk-btn dk-btn--primary">Sign up</button></p>
    </form>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const form = vp.querySelector('form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    const ok = values.email.includes('@');
    // The fix: a reset puts each field back to its default, so set the defaults first.
    if (keep) for (const [name, value] of Object.entries(values)) form.elements[name].defaultValue = ok ? '' : value;
    form.reset();
    const status = vp.querySelector('[data-state]');
    status.textContent = ok ? 'Signed up. The form is clear.' : `Enter a full email address. Name now reads: ${form.elements.name.value || 'nothing'}.`;
    status.className = ok ? 'dk-ok' : keep ? 'dk-warn' : 'dk-bad';
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
