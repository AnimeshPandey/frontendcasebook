import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, explicit) => {
    const saved = { name: 'Rui', weekly: true };
    vp.innerHTML = `<form class="dk-fs-13 dk-lh-15">
        <label class="dk-block">Name <input name="name" value="Rui" class="dk-p-6-8 dk-border dk-r-6 dk-bg dk-ink dk-font-inherit dk-w-full dk-border-box"></label>
        <label class="dk-block dk-mt-8"><input type="checkbox" name="weekly"> Email me every week</label>
        <button class="dk-mt-8 case-check__opt">Save</button>
      </form>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">Stored: <code data-stored></code></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const form = vp.querySelector('form');
    const save = () => {
      const data = Object.fromEntries(new FormData(form));
      // An unchecked box is not in the data, so merging leaves the old value in place.
      Object.assign(saved, data, explicit ? { weekly: form.elements.weekly.checked } : {});
      vp.querySelector('[data-stored]').textContent = JSON.stringify(saved);
      const wanted = form.elements.weekly.checked;
      const right = Boolean(saved.weekly) === wanted;
      const state = vp.querySelector('[data-state]');
      state.textContent = right ? `Weekly email is ${wanted ? 'on' : 'off'}, as chosen.` : 'The box is clear, and weekly email is still on.';
      state.className = right ? 'dk-ok' : 'dk-bad';
    };
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      save();
    });
    // The person has just cleared the box and pressed Save.
    save();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
