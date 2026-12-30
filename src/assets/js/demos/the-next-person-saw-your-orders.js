import { wireToggleDemo } from './_demo-utils.js';

const PEOPLE = { asha: ['Asha', 'Steel kettle', 'Two mugs'], ben: ['Ben', 'Desk lamp'] };

const draw = (vp, clears) => {
  const cache = new Map();
  let user = 'asha';
  let requests = 0;
  vp.innerHTML = `<p class="dk-m-0 dk-fs-13 dk-lh-15" data-who></p>
    <ul class="dk-mt-8 dk-fs-13 dk-lh-15" data-orders aria-label="Orders"></ul>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15" data-requests></p>
    <p class="dk-mt-8 dk-m-0"><button type="button" class="dk-btn dk-btn--primary" data-swap></button></p>
    <p class="dk-mt-8 dk-m-0 dk-fs-13 dk-lh-15"><strong role="status" data-state></strong></p>`;
  const list = vp.querySelector('[data-orders]');
  const swap = vp.querySelector('[data-swap]');
  const status = vp.querySelector('[data-state]');
  const load = () => {
    if (!cache.has('orders')) {
      requests += 1;
      cache.set('orders', { owner: user, items: PEOPLE[user].slice(1) });
    }
    return cache.get('orders'); // the key says what, not whose
  };
  const show = () => {
    const entry = load();
    const name = PEOPLE[user][0];
    const other = user === 'asha' ? 'ben' : 'asha';
    vp.querySelector('[data-who]').textContent = `Signed in: ${name}`;
    list.innerHTML = entry.items.map((item) => `<li>${item}</li>`).join('');
    vp.querySelector('[data-requests]').textContent = `Requests made: ${requests}`;
    swap.textContent = `Sign out, sign in as ${PEOPLE[other][0]}`;
    status.textContent = entry.owner === user
      ? `${name} sees their own orders.`
      : `${name} is looking at the orders of ${PEOPLE[entry.owner][0]}.`;
    status.className = entry.owner === user ? 'dk-ok' : 'dk-bad';
  };
  swap.addEventListener('click', () => {
    user = user === 'asha' ? 'ben' : 'asha';
    if (clears) cache.clear();
    show();
  });
  show();
};

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => draw(vp, false),
    renderFixed: (vp) => draw(vp, true),
  });
}
