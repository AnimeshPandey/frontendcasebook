import { wireToggleDemo } from './_demo-utils.js';

export function initDemo(root) {
  // Two of three boxes start ticked, so the parent should look half ticked.
  const draw = (vp, viaProperty) => {
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15"><label><input type="checkbox" data-all> All toppings</label></p>
      <ul class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">
        <li><label><input type="checkbox" data-one checked> Basil</label></li>
        <li><label><input type="checkbox" data-one checked> Olives</label></li>
        <li><label><input type="checkbox" data-one> Onion</label></li>
      </ul>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15">The code runs <code data-code></code></p>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
    const all = vp.querySelector('[data-all]');
    const ones = [...vp.querySelectorAll('[data-one]')];
    const status = vp.querySelector('[data-state]');
    vp.querySelector('[data-code]').textContent = viaProperty ? 'box.indeterminate = some' : "box.toggleAttribute('indeterminate', some)";
    const sync = () => {
      const ticked = ones.filter((b) => b.checked).length;
      const some = ticked > 0 && ticked < ones.length;
      all.checked = ticked === ones.length;
      if (viaProperty) all.indeterminate = some;
      else all.toggleAttribute('indeterminate', some);
      const looks = all.indeterminate ? 'half ticked' : all.checked ? 'ticked' : 'empty';
      status.textContent = `${ticked} of ${ones.length} chosen. The parent box looks ${looks}.`;
      status.className = some && !all.indeterminate ? 'dk-bad' : 'dk-ok';
    };
    all.addEventListener('change', () => {
      ones.forEach((b) => { b.checked = all.checked; });
      sync();
    });
    ones.forEach((b) => b.addEventListener('change', sync));
    sync();
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
