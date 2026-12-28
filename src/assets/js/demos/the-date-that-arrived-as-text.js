import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, convert) => {
    const order = { id: 7, placed: new Date(Date.UTC(2026, 11, 24, 9, 30)) };
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">Sent: <code data-sent></code></p>
      <button type="button" class="dk-btn dk-mt-8" data-show>Show the order year</button>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state>Not shown yet</strong></p>`;
    const sent = JSON.stringify(order);
    vp.querySelector('[data-sent]').textContent = sent;
    const state = vp.querySelector('[data-state]');
    vp.querySelector('[data-show]').addEventListener('click', () => {
      const data = JSON.parse(sent);
      const placed = convert ? new Date(data.placed) : data.placed;
      try {
        state.textContent = `Ordered in ${placed.getUTCFullYear()}`;
        state.className = 'dk-ok';
      } catch (error) {
        state.textContent = `${error.name}: getUTCFullYear is not a function`;
        state.className = 'dk-bad';
      }
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
