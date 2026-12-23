import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const CAFES = ['the station kiosk', 'the school canteen', 'the hospital café', 'the market stall', 'the bookshop café', 'the riverside deli', 'the gym bar'];
export const CLOSED = 2;

// One order's screen before the BFF: each resource needs ids from the one it depends on.
export const ORDER_SCREEN = [
  { name: 'order', dependsOn: null, requests: 1 },
  { name: 'café', dependsOn: 'order', requests: 1 },
  { name: 'line items', dependsOn: 'order', requests: 1 },
  { name: 'delivery', dependsOn: 'order', requests: 1 },
  { name: 'products', dependsOn: 'line items', requests: 3 },
];

export function restPlan(screen) {
  const depth = (r) => (r.dependsOn ? 1 + depth(screen.find((p) => p.name === r.dependsOn)) : 1);
  return { requests: screen.reduce((n, r) => n + r.requests, 0), roundTrips: Math.max(...screen.map(depth)) };
}

export const ordersFor = (n) => Array.from({ length: n }, (_, i) => ({ id: 4101 + i, cafeId: i % CAFES.length }));

export function createLoader(batch) {
  const cache = new Map();
  let queue = [];
  return (key) => {
    if (cache.has(key)) return cache.get(key);
    const p = new Promise((resolve, reject) => {
      queue.push({ key, resolve, reject });
      if (queue.length > 1) return;
      queueMicrotask(() => {
        const jobs = queue;
        queue = [];
        Promise.resolve().then(() => batch(jobs.map((j) => j.key))).then(
          (values) => jobs.forEach((j, i) => (values[i] instanceof Error ? j.reject(values[i]) : j.resolve(values[i]))),
          (e) => jobs.forEach((j) => j.reject(e)),
        );
      });
    });
    cache.set(key, p);
    return p;
  };
}

function services(n, closed, batchThrows) {
  const calls = [];
  const gone = (id) => id === closed;
  return {
    calls,
    listOrders: async () => { calls.push({ path: `/orders?limit=${n}`, keys: [] }); return ordersFor(n); },
    getCafe: async (id) => {
      calls.push({ path: `/cafes/${id}`, keys: [id] });
      if (gone(id)) throw new Error('account closed');
      return { id, name: CAFES[id] };
    },
    getCafes: async (ids) => {
      calls.push({ path: `/cafes?ids=${ids.join(',')}`, keys: ids });
      if (batchThrows && ids.some(gone)) throw new Error('account closed');
      return ids.map((id) => (gone(id) ? new Error('account closed') : { id, name: CAFES[id] }));
    },
  };
}

async function orderCard(order, cafeOf) {
  try {
    return { id: order.id, cafe: (await cafeOf(order.cafeId)).name };
  } catch {
    return { id: order.id, cafe: null };
  }
}

export async function openOrdersPage({ orders = 50, batching = false, closed = null, batchThrows = false } = {}) {
  const api = services(orders, closed, batchThrows);
  const cafeOf = batching ? createLoader(api.getCafes) : api.getCafe;
  const list = await api.listOrders();
  const rows = await Promise.all(list.map((o) => orderCard(o, cafeOf)));
  const asked = CAFES.map((_, id) => api.calls.filter((c) => c.keys.includes(id)).length);
  return { browserRequests: 1, calls: api.calls, rows, asked, missing: rows.filter((r) => !r.cafe).length };
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function logLines(calls) {
  const shown = calls.length > 5 ? [...calls.slice(0, 3), null, calls[calls.length - 1]] : calls;
  return shown.map((c) => (c
    ? `<li><code class="dk-block dk-mono dk-fs-12 dk-break">GET ${c.path}</code></li>`
    : `<li class="dk-fs-12 dk-muted">${calls.length - 4} more café lookups</li>`)).join('');
}

function report(r, thrown, mode, ui) {
  const fixed = mode === 'fixed';
  const cafes = new Set(ordersFor(ui.orders).map((o) => o.cafeId)).size;
  const head = status(`The browser sent ${plural(r.browserRequests, 'request', 'requests')}. The BFF made ${plural(r.calls.length, 'backend call', 'backend calls')} to answer it.`, r.calls.length > 2 ? 'bad' : 'ok');
  const detail = fixed
    ? `1 call for the ${ui.orders} orders, then 1 call for ${r.calls[1].keys.length} cafés, each asked for once.`
    : `1 call for the ${ui.orders} orders, then ${r.calls.length - 1} café lookups, though only ${cafes} cafés placed those orders.`;
  const closed = ui.closed
    ? `<p class="dk-m-t6 dk-fw-400">${r.missing} of ${ui.orders} rows show "café unavailable", because the hospital café's account was closed. The other ${ui.orders - r.missing} show their café.${fixed ? ` If the batch function had thrown instead of returning an error for that one café, ${thrown.missing} of ${ui.orders} rows would have lost their café.` : ''}</p>`
    : '';
  const plan = restPlan(ORDER_SCREEN);
  const more = `
    <p class="dk-m-t10 dk-fw-700">Backend calls, in order</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${logLines(r.calls)}</ul>
    <p class="dk-m-t10 dk-fw-700">Lookups per café</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${CAFES.map((name, id) => `<li class="dk-flex dk-between dk-gap-8 dk-p-4-0 dk-border-t"><span class="dk-min-w-0 dk-break">${name}</span><span class="dk-tabular dk-fw-700">${r.asked[id]}</span></li>`).join('')}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The Network panel shows the same single request in both versions. Before the BFF, one order's screen took the browser ${plan.requests} requests over ${plan.roundTrips} round trips.</p>`;
  return { live: `<p class="dk-m-0">${head}</p><p class="dk-m-t6 dk-fw-400">${detail}</p>${closed}`, more };
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">The orders page calls the BFF once. The BFF fetches the orders and builds each row with <code>orderCard</code>, the function the single-order screen uses. ${fixed
      ? '<code>orderCard</code> now asks a loader for the café. The loader collects every id asked for before its microtask runs, then makes one call.'
      : '<code>orderCard</code> looks up the café for its own order, one call each.'}</p>
    <label class="dk-block dk-m-t8 dk-fs-13 dk-fw-700" for="orb-orders">Orders on the page</label>
    <select id="orb-orders" data-orders class="dk-block dk-w-full dk-border-box dk-mt-4 dk-p-6-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit">
      ${[10, 50, 200].map((n) => `<option value="${n}"${n === ui.orders ? ' selected' : ''}>${n} orders</option>`).join('')}
    </select>
    <label class="dk-flex dk-items-center dk-gap-8 dk-m-t8 dk-fs-13 dk-pointer"><input type="checkbox" data-closed${ui.closed ? ' checked' : ''}><span class="dk-flex-1 dk-min-w-0">The hospital café's account was closed</span></label>
    <div class="dk-mt-8">${btn('Open the orders page', 'data-run', true)}</div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>
    <div data-more class="dk-fs-13 dk-lh-15"></div>`;
  const out = vp.querySelector('[data-out]');
  const more = vp.querySelector('[data-more]');
  const show = async () => {
    ui.ran = true;
    const opts = { orders: ui.orders, batching: fixed, closed: ui.closed ? CLOSED : null };
    const [r, thrown] = await Promise.all([openOrdersPage(opts), openOrdersPage({ ...opts, batchThrows: true })]);
    const html = report(r, thrown, mode, ui);
    out.innerHTML = html.live;
    more.innerHTML = html.more;
  };
  vp.querySelector('[data-orders]').addEventListener('change', (e) => { ui.orders = Number(e.target.value); if (ui.ran) show(); });
  vp.querySelector('[data-closed]').addEventListener('change', (e) => { ui.closed = e.target.checked; if (ui.ran) show(); });
  vp.querySelector('[data-run]').addEventListener('click', show);
  if (ui.ran) show();
}

export function initDemo(root) {
  const ui = { orders: 50, closed: false, ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
