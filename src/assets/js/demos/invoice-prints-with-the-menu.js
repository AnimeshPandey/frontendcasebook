import { wireToggleDemo } from './_demo-utils.js';

const rows = ['Keyboard', 'Monitor arm', 'Desk lamp', 'USB hub, 4 ports', 'Webcam', 'Headset'];

// A small picture of two printed sheets. Printing itself would open a dialog.
function sheets(fixed) {
  const line = (text, cls = '') => `<div class="dk-border-b dk-p-2-0 ${cls}">${text}</div>`;
  const head = line('<strong>Item · Price</strong>');
  const item = (name, i) => line(`${name} · ₹${(i + 1) * 450}${name.startsWith('USB') ? '<br>Cable included' : ''}`);
  const sheet = (n, body) => `<div class="dk-border-2-solid-border dk-p-8 dk-flex-1-1-140 dk-min-w-0"><div class="dk-fs-13"><em>Sheet ${n}</em></div>${body}</div>`;
  if (!fixed) {
    return sheet(1, line('Home · Orders · Account') + line('<span class="dk-muted">[Cookie banner]</span>') + head + rows.slice(0, 3).map(item).join('') + line('USB hub, 4 ports · ₹1800'))
      + sheet(2, line('Cable included') + rows.slice(4).map((n, i) => item(n, i + 4)).join('') + line('[Chat button]'));
  }
  return sheet(1, head + rows.slice(0, 4).map(item).join('')) + sheet(2, head + rows.slice(4).map((n, i) => item(n, i + 4)).join(''));
}

export function initDemo(root) {
  const draw = (vp, fixed) => {
    vp.innerHTML = `
      <p class="dk-m-0 dk-fs-13 dk-lh-15">A drawing of the printed invoice ${fixed ? 'with' : 'without'} a print stylesheet.</p>
      <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8" data-sheets>${sheets(fixed)}</div>`;
  };
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
