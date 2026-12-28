import { wireToggleDemo } from './_demo-utils.js';

const CHOSEN = ['Remote', 'Full time'];

export function initDemo(root) {
  const draw = (vp, asArray) => {
    const chosen = new Set(CHOSEN);
    // The text a save would write to storage.
    const saved = JSON.stringify({ filters: asArray ? [...chosen] : chosen });
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Chosen: ${CHOSEN.join(', ')}</p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Saved text: <code data-saved></code></p>
      <button type="button" class="dk-btn dk-mt-8" data-reload>Reload the page</button>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Not reloaded yet</strong></p>`;
    vp.querySelector('[data-saved]').textContent = saved;
    const state = vp.querySelector('[data-state]');
    vp.querySelector('[data-reload]').addEventListener('click', () => {
      const data = JSON.parse(saved);
      const filters = asArray ? new Set(data.filters) : data.filters;
      try {
        const kept = CHOSEN.filter((name) => filters.has(name));
        state.textContent = `Restored: ${kept.join(', ')}`;
        state.className = 'dk-ok';
      } catch (error) {
        state.textContent = `${error.name}: has is not a function`;
        state.className = 'dk-bad';
      }
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
