import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // A pretend server that replaces the record with whatever the form sent.
  const draw = (vp, attribute) => {
    const record = { name: 'Priya Rao', email: 'priya@example.com' };
    vp.innerHTML = `<form class="dk-fs-13 dk-lh-15">
        <p class="dk-m-0"><label>Name <input name="name" autocomplete="off"></label></p>
        <p class="dk-mt-8 dk-m-0"><label>Email, set by your admin <input name="email" autocomplete="off" ${attribute}></label></p>
        <p class="dk-mt-8 dk-m-0"><button>Save</button></p>
      </form>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Sent: <code data-sent>nothing yet</code></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const form = vp.querySelector('form');
    form.elements.name.value = record.name;
    form.elements.email.value = record.email;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const sent = Object.fromEntries(new FormData(form));
      vp.querySelector('[data-sent]').textContent = JSON.stringify(sent);
      const saved = { name: sent.name ?? '', email: sent.email ?? '' };
      const status = vp.querySelector('[data-state]');
      status.textContent = saved.email ? `Saved. Email is still ${saved.email}.` : 'Saved. The email is now empty.';
      status.className = saved.email ? 'dk-ok' : 'dk-bad';
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, 'disabled'),
    renderFixed: (vp) => draw(vp, 'readonly'),
  });
}
