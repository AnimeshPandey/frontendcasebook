import { wireToggleDemo, PRM } from './_demo-utils.js';
import { status } from './kit/kit.js';

const w = (id, label, dataset, groupBy, measures, extra = {}, limit) => ({ id, label, dataset, groupBy, measures, filters: { range: 'last-30-days', ...extra }, ...(limit ? { limit } : {}) });

// In the order they were added to the dashboard, which is the order they mount and fetch.
export const DASHBOARD = [
  w('revenue-by-day', 'Revenue by day', 'orders', ['day'], ['sum:revenue']),
  w('order-value-by-day', 'Order value by day', 'orders', ['day'], ['avg:order_value']),
  w('users-by-day', 'Users by day', 'sessions', ['day'], ['distinct:users']),
  w('clicks-by-day', 'Clicks by day', 'ads', ['day'], ['sum:clicks']),
  w('revenue', 'Revenue', 'orders', [], ['sum:revenue']),
  w('impressions-by-day', 'Impressions by day', 'ads', ['day'], ['sum:impressions']),
  w('revenue-by-region', 'Revenue by region', 'orders', ['region'], ['sum:revenue']),
  w('sessions-by-day', 'Sessions by day', 'sessions', ['day'], ['count:sessions']),
  w('orders-by-region', 'Orders by region', 'orders', ['region'], ['count:orders']),
  w('sessions-by-channel', 'Sessions by channel', 'sessions', ['channel'], ['count:sessions']),
  w('spend-by-channel', 'Spend by channel', 'ads', ['channel'], ['sum:spend']),
  w('duration-by-channel', 'Visit length by channel', 'sessions', ['channel'], ['avg:duration']),
  w('spend-by-region', 'Spend by region', 'ads', ['region'], ['sum:spend']),
  w('orders', 'Orders', 'orders', [], ['count:orders']),
  w('revenue-by-day-channel', 'Revenue by day and channel', 'orders', ['day', 'channel'], ['sum:revenue']),
  w('spend-by-day-channel', 'Spend by day and channel', 'ads', ['day', 'channel'], ['sum:spend']),
  w('sessions', 'Sessions', 'sessions', [], ['count:sessions']),
  w('clicks-by-day-channel', 'Clicks by day and channel', 'ads', ['day', 'channel'], ['sum:clicks']),
  w('top-campaigns', 'Top 10 campaigns', 'ads', ['campaign'], ['sum:spend'], {}, 10),
  w('orders-by-channel', 'Orders by channel', 'orders', ['channel'], ['count:orders']),
  w('top-products', 'Top 10 products', 'orders', ['product'], ['sum:revenue'], {}, 10),
  w('emea-revenue-by-day', 'EMEA revenue by day', 'orders', ['day'], ['sum:revenue'], { region: 'EMEA' }),
  w('spend', 'Ad spend', 'ads', [], ['sum:spend']),
  w('emea-sessions-by-day', 'EMEA sessions by day', 'sessions', ['day'], ['count:sessions'], { region: 'EMEA' }),
];
export const ABOVE_FOLD = ['revenue', 'orders', 'sessions', 'spend', 'revenue-by-day', 'sessions-by-day', 'spend-by-channel', 'orders-by-channel'];

export const RTT = 80;
export const SLOTS = 4;
export const QUERY_MS = { orders: 600, sessions: 900, ads: 400 };
export const PLANS = ['one request per widget, in page order', 'merged queries, in page order', 'merged queries, visible widgets first'];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shape = (x) => JSON.stringify([x.dataset, [...x.groupBy].sort(), Object.entries(x.filters).sort()]);

export function mergeExact(widgets) {
  const out = [];
  const at = new Map();
  for (const x of widgets) {
    // A top-10 list ranks by its own measure, so it never shares.
    const q = x.limit ? undefined : at.get(shape(x));
    if (q) {
      q.widgets.push(x.id);
      for (const m of x.measures) if (!q.measures.includes(m)) q.measures.push(m);
      continue;
    }
    const fresh = { dataset: x.dataset, groupBy: x.groupBy, filters: x.filters, measures: [...x.measures], widgets: [x.id] };
    out.push(fresh);
    if (!x.limit) at.set(shape(x), fresh);
  }
  return out;
}

export function plan(widgets, how) {
  const qs = how === PLANS[0] ? widgets.map((x) => ({ dataset: x.dataset, groupBy: x.groupBy, filters: x.filters, measures: x.measures, widgets: [x.id] })) : mergeExact(widgets);
  if (how !== PLANS[2]) return qs;
  const seen = (q) => q.widgets.some((id) => ABOVE_FOLD.includes(id));
  return [...qs.filter(seen), ...qs.filter((q) => !seen(q))];
}

export function load(rand, widgets, how) {
  const queries = plan(widgets, how);
  const slots = Array(SLOTS).fill(0);
  const done = {};
  const position = {};
  let warehouseMs = 0;
  queries.forEach((q, n) => {
    const run = QUERY_MS[q.dataset] * (0.7 + rand() * 0.6) * (1 + 0.1 * (q.measures.length - 1));
    warehouseMs += run;
    const i = slots.indexOf(Math.min(...slots));
    slots[i] += RTT + run;
    for (const id of q.widgets) {
      done[id] = slots[i];
      position[id] = n + 1;
    }
  });
  const visibleMs = Math.max(...ABOVE_FOLD.map((id) => done[id]));
  return { requests: queries.length, visibleMs, allMs: Math.max(...Object.values(done)), warehouseMs, done, position, shared: Object.fromEntries(queries.flatMap((q) => q.widgets.map((id) => [id, q.widgets.length > 1]))) };
}

export function averages(how, loads = 200) {
  const rs = Array.from({ length: loads }, (_, i) => load(mulberry32(102 + i), DASHBOARD, how));
  const avg = (k) => rs.reduce((a, r) => a + r[k], 0) / loads;
  return { requests: rs[0].requests, visibleMs: avg('visibleMs'), allMs: avg('allMs'), warehouseMs: avg('warehouseMs') };
}

export const sec = (ms, d = 2) => `${(ms / 1000).toFixed(d)} s`;

const MUTED = 'font-size:12px;color:var(--casebook-ink-muted);';
const GRID = 'list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(max(7.5rem,calc((100% - 18px) / 4)),1fr));gap:6px;';
const tileStyle = (ready) => `min-width:0;overflow-wrap:anywhere;padding:6px 8px;border-radius:6px;border:1px ${ready ? 'solid var(--casebook-ink)' : 'dashed var(--casebook-border)'};`;

let stop = () => {};

function setup(vp, mode, prm) {
  stop();
  const fixed = mode === 'fixed';
  const how = fixed ? PLANS[2] : PLANS[0];
  const byId = Object.fromEntries(DASHBOARD.map((x) => [x.id, x]));
  const below = DASHBOARD.filter((x) => !ABOVE_FOLD.includes(x.id));
  const preview = load(mulberry32(102), DASHBOARD, how);
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A marketing dashboard with 24 widgets, over a warehouse that runs 4 queries at a time. ${fixed
      ? 'One planner merges widgets that share a dataset, grouping and filters, then sends the queries for the top of the page first.'
      : 'Each widget fetches its own data when it mounts, in the order it was added to the dashboard.'}</p>
    <button class="dk-btn dk-btn--primary dk-mt-8" type="button" data-run>Open the dashboard</button>
    <p aria-hidden="true" data-clock style="margin:8px 0 0;${MUTED}">${preview.requests} requests will be sent.</p>
    <p style="margin:8px 0 0;font-weight:700;">Top of the page</p>
    <ul style="${GRID}">${ABOVE_FOLD.map((id) => `<li data-tile="${id}" style="${tileStyle(false)}"><span style="display:block;font-weight:700;">${byId[id].label}</span><span style="display:block;${MUTED}">query ${preview.position[id]} of ${preview.requests}${preview.shared[id] ? ', shared' : ''}</span><span data-t style="display:block;font-size:12px;">not loaded</span></li>`).join('')}</ul>
    <p style="margin:8px 0 0;"><strong>Below the fold</strong>, where nobody has scrolled yet: <span data-below>0 of ${below.length} ready</span></p>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;

  vp.querySelector('[data-run]').addEventListener('click', () => {
    stop();
    const r = load(mulberry32(102), DASHBOARD, how);
    const avg = averages(how);
    const merged = averages(PLANS[1]);
    const out = vp.querySelector('[data-out]');
    const clock = vp.querySelector('[data-clock]');
    const belowEl = vp.querySelector('[data-below]');
    const timers = [];
    let belowReady = 0;
    const show = (id) => {
      const tile = vp.querySelector(`[data-tile="${id}"]`);
      if (tile) {
        tile.setAttribute('style', tileStyle(true));
        tile.querySelector('[data-t]').textContent = `ready at ${sec(r.done[id])}`;
      } else belowEl.textContent = `${++belowReady} of ${below.length} ready`;
    };
    const finish = () => {
      stop();
      clock.textContent = `${r.requests} requests sent, finished at ${sec(r.allMs)}.`;
      out.innerHTML = `${status(`The top of the page was ready at ${sec(r.visibleMs)}`, fixed ? 'ok' : 'bad')}, and all 24 widgets at ${sec(r.allMs)}, from ${r.requests} requests.
        Averaged over 200 loads: top of the page ${sec(avg.visibleMs)}, everything ${sec(avg.allMs)}, ${sec(avg.warehouseMs, 1)} of warehouse time.
        ${fixed
          ? `Merging alone, still in page order, gets the top to ${sec(merged.visibleMs)}. Sending the ${new Set(ABOVE_FOLD.map((id) => r.position[id])).size} queries behind the top of the page first does the rest.`
          : `Ad spend, a number in the top row, is query ${r.position.spend} of ${r.requests}, because it was added late.`}`;
    };
    for (const x of DASHBOARD) {
      const t = vp.querySelector(`[data-tile="${x.id}"] [data-t]`);
      if (t) t.textContent = 'waiting';
      vp.querySelector(`[data-tile="${x.id}"]`)?.setAttribute('style', tileStyle(false));
    }
    belowEl.textContent = `0 of ${below.length} ready`;
    if (prm) {
      DASHBOARD.forEach((x) => show(x.id));
      return finish();
    }
    out.textContent = `Loading: ${r.requests} requests sent, and the warehouse runs ${SLOTS} at a time.`;
    const started = performance.now();
    const tick = setInterval(() => { clock.textContent = `${r.requests} requests sent, ${sec(performance.now() - started, 1)} so far.`; }, 100);
    for (const x of DASHBOARD) timers.push(setTimeout(() => show(x.id), r.done[x.id]));
    timers.push(setTimeout(finish, r.allMs + 20));
    stop = () => { clearInterval(tick); timers.forEach(clearTimeout); stop = () => {}; };
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp, prm) => setup(vp, 'broken', prm),
    renderFixed: (vp, prm) => setup(vp, 'fixed', prm),
  });
}
