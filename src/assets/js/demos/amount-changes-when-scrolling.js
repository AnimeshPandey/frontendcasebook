import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  const draw = (vp, fixed) => {
    const attrs = fixed ? 'type="text" inputmode="numeric" spellcheck="false"' : 'type="number" step="1"';
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">Click in the field, keep the pointer over it, and scroll. You need a mouse wheel or a trackpad.</p>
      <p class="dk-mt-8"><label>Yearly budget in rupees<br><input ${attrs} value="48000" class="dk-fs-16"></label></p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Value: 48000. Saved value and field agree.</p>`;
    const field = vp.querySelector('input');
    field.addEventListener('input', () => {
      vp.querySelector('[data-out]').innerHTML = field.value === '48000'
        ? 'Value: 48000. Saved value and field agree.'
        : `Value: ${Number(field.value) || 0}. <strong class="dk-bad">The budget changed.</strong>`;
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
