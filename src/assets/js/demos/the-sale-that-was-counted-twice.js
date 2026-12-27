import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const ORDER = { number: 'A-1001', amount: 40 };

export const VISITS = {
  ok: { label: 'The reply arrives', replyLost: false, views: 1 },
  lost: { label: 'The reply is lost', replyLost: true, views: 1 },
  reload: { label: 'The page is reloaded', replyLost: false, views: 2 },
};

// One purchase, sent by a page that may resend it or be opened again.
export function runVisit(key, byOrder) {
  const visit = VISITS[key];
  const seen = new Set();
  const rows = [];
  const sent = [];
  let made = 0;
  const receive = (id) => {
    sent.push(id);
    if (seen.has(id)) return;
    seen.add(id);
    rows.push(ORDER.amount);
  };
  for (let view = 0; view < visit.views; view++) {
    const idFor = () => (byOrder ? `purchase:${ORDER.number}` : `send-${++made}`);
    receive(idFor());
    if (visit.replyLost) receive(idFor()); // no answer came back, so the page sends again
  }
  return { sent, count: rows.length, revenue: rows.reduce((sum, n) => sum + n, 0) };
}

export function initDemo(root) {
  let key = 'lost';
  let byOrder = false;

  const draw = (vp) => {
    if (!vp.querySelector('[data-out]')) {
      vp.innerHTML = `
        <p class="dk-m-0 dk-fs-13 dk-lh-15">One customer, one order, $40. The page reports the sale to the shop's own collector.</p>
        <div role="group" aria-label="What happens on the way" class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${Object.entries(VISITS)
          .map(([id, v]) => btn(v.label, `data-key="${id}"`))
          .join('')}</div>
        <div class="dk-mt-10 dk-fs-13 dk-lh-15" data-out></div>`;
      vp.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-key]');
        if (!button) return;
        key = button.dataset.key;
        draw(vp);
      });
    }
    for (const button of vp.querySelectorAll('button[data-key]')) {
      const on = button.dataset.key === key;
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('dk-btn--primary', on);
    }
    const { sent, count, revenue } = runVisit(key, byOrder);
    vp.querySelector('[data-out]').innerHTML = `
      <p class="dk-m-0">Ids the collector received:</p>
      <ul class="dk-m-t6">${sent.map((id) => `<li class="dk-break-word"><code>${id}</code></li>`).join('')}</ul>
      <p class="dk-m-t6" role="status">${count === 1 ? status('Dashboard: 1 sale. It matches the orders.', 'ok') : status(`Dashboard: ${count} sales from 1 order.`, 'bad')}</p>
      <p class="dk-m-t6">Revenue shown: $${revenue}</p>`;
  };

  wireToggleDemo(root, {
    renderBroken: (vp) => { byOrder = false; draw(vp); },
    renderFixed: (vp) => { byOrder = true; draw(vp); },
  });
}
