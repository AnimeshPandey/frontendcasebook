import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, checked) => {
  let coupons = ['spring10'];
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">A basket summary that shows the first coupon in capitals.</p>
    <div class="dk-border dk-r-8 dk-p-8 dk-mt-8" data-summary></div>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-remove>Remove the coupon</button></p>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const summary = vp.querySelector('[data-summary]');
  const status = vp.querySelector('[data-state]');
  const render = () => {
    summary.textContent = '';
    const first = coupons[0];
    const label = checked && first === undefined ? 'No coupon applied' : `Coupon: ${first.toUpperCase()}`;
    summary.textContent = `Total: 24.00. ${label}.`;
  };
  render();
  vp.querySelector('[data-remove]').addEventListener('click', () => {
    coupons = [];
    try {
      render();
      status.textContent = 'The summary still shows.';
      status.className = 'dk-ok';
    } catch (error) {
      status.textContent = `The summary is blank. ${error.name}: ${error.message}`;
      status.className = 'dk-bad';
    }
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
