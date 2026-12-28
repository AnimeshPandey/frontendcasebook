import { wireToggleDemo } from './_demo-utils.js';

const ORDERS = ['Order 1041', 'Order 1042', 'Order 1043', 'Order 1044', 'Order 1045'];
// What the settings endpoint sends for a person who never chose a page size.
const SAVED = '{ "pageSize": null }';

export function initDemo(root) {
  const draw = (vp, handleNull) => {
    const settings = JSON.parse(SAVED);
    let size;
    if (handleNull) {
      size = settings.pageSize ?? 3;
    } else {
      const { pageSize = 3 } = settings;
      size = pageSize;
    }
    const rows = ORDERS.slice(0, size);
    vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15">The server sent <code>${SAVED}</code></p>
      <p class="dk-mt-8 dk-fs-13 dk-lh-15">Page size used: <strong data-size>${size}</strong></p>
      <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-rows></ul>
      <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" class="${rows.length ? 'dk-ok' : 'dk-bad'}" data-state>${rows.length ? `Showing ${rows.length} of ${ORDERS.length} orders` : 'No orders found'}</strong></p>`;
    const list = vp.querySelector('[data-rows]');
    rows.forEach((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      list.append(item);
    });
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
