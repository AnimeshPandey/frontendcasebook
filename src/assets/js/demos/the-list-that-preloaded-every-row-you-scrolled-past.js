import { wireToggleDemo } from './_demo-utils.js';

const draw = (vp, moved) => {
  const rows = Array.from({ length: 40 }, (_, i) => `<li><a href="#order-${i + 1}" data-row="${i + 1}">Order ${i + 1}</a></li>`).join('');
  vp.innerHTML = `<style>
      .cbk-orders { height:176px; overflow:auto; margin:8px 0 0; padding:0; list-style:none; border:2px solid var(--casebook-ink); border-radius:8px; }
      .cbk-orders li { margin:0; padding:0; }
      .cbk-orders a { display:block; box-sizing:border-box; height:44px; padding:10px 12px; color:var(--casebook-ink); }
      .cbk-orders a[data-loaded] { font-weight:700; text-decoration-thickness:3px; }
    </style>
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Rest the mouse on the list and turn the wheel, or press the button and put the pointer on the list.</p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn" data-auto>Scroll by itself</button></p>
    <ul class="cbk-orders" data-list tabindex="0" aria-label="Orders">${rows}</ul>
    <p class="dk-break dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><span role="status">Orders preloaded: <strong data-count>0</strong></span></p>`;
  const list = vp.querySelector('[data-list]');
  const count = vp.querySelector('[data-count]');
  const auto = vp.querySelector('[data-auto]');
  const loaded = new Set();
  // Stands in for a request. A real app would fetch the order here.
  const preload = (link) => {
    loaded.add(link.dataset.row);
    link.dataset.loaded = '';
    count.textContent = String(loaded.size);
  };
  list.querySelectorAll('a').forEach((link) => {
    if (!moved) {
      link.addEventListener('pointerenter', () => preload(link));
      return;
    }
    let timer = 0;
    const arm = () => { timer = timer || setTimeout(() => preload(link), 80); };
    const disarm = () => { clearTimeout(timer); timer = 0; };
    link.addEventListener('pointermove', (event) => { if (event.pointerType !== 'touch') arm(); });
    link.addEventListener('pointerleave', disarm);
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) arm(); });
    link.addEventListener('blur', disarm);
  });
  auto.addEventListener('click', () => {
    auto.disabled = true;
    let steps = 0;
    const step = () => {
      if (!list.isConnected) return;
      list.scrollBy(0, 44);
      steps += 1;
      if (steps < 20) setTimeout(step, 150);
      else auto.disabled = false;
    };
    setTimeout(step, 2000);
  });
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
