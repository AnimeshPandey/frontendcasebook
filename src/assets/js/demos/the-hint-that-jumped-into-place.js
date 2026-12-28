import { wireToggleDemo } from './_demo-utils.js';
import { btn } from './kit/kit.js';

// The hint sits centred under the button, so it has to be measured before it can be placed.
export function place(anchor, hint) {
  const left = Math.max(0, anchor.offsetLeft + (anchor.offsetWidth - hint.offsetWidth) / 2);
  hint.style.marginLeft = `${left}px`;
  return Math.round(left);
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <div><div class="dk-flex dk-mt-8" data-row>${btn('Load the report', 'data-load', true)}</div>
      <p class="dk-mt-8 dk-fs-13" data-hint hidden>Export is in this menu</p></div>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out></p>`;
    const row = vp.querySelector('[data-row]');
    row.style.justifyContent = 'center';
    const hint = vp.querySelector('[data-hint]');
    hint.style.width = 'fit-content';
    const out = vp.querySelector('[data-out]');
    const button = vp.querySelector('[data-load]');
    button.addEventListener('click', () => {
      hint.hidden = true;
      hint.style.marginLeft = '0px';
      out.textContent = 'Loading...';
      // The data arrives later, so nobody is clicking when the hint appears.
      setTimeout(() => {
        hint.hidden = false;
        if (fixed) {
          const x = place(button, hint);
          out.textContent = `Placed before the first paint, at ${x}px.`;
          return;
        }
        out.textContent = 'Painted at 0px.';
        // Held long enough to see. A real frame is much shorter.
        setTimeout(() => {
          const x = place(button, hint);
          out.textContent = `Painted at 0px, then moved to ${x}px.`;
        }, 600);
      }, 300);
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
