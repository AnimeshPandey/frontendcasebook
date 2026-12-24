import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const BACKS = 2000;
export const RELOAD_MS = 450;
export const RESTORE_MS = 10;
export const PAGE_KB = 120;
export const REFETCH_MS = 150;
export const REFETCH_KB = 8;
export const DATA_CHANGE_MS = 300_000;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

// The book's assumptions: 70% of trips last 5-60 s, the rest 1-10 min; stock changes every 5 min on average.
export function backTrips(rng, count) {
  return Array.from({ length: count }, () => {
    const awayMs = rng.next() < 0.7 ? rng.int(5_000, 60_000) : rng.int(60_000, 600_000);
    return { awayMs, changed: -Math.log(1 - rng.next()) * DATA_CHANGE_MS < awayMs };
  });
}

export const SHIPPED = { unload: true, noStore: true, socketOpen: true };
export const FIXED_PAGE = { unload: false, noStore: false, socketOpen: false };

export const TRAITS = [
  { key: 'unload', label: 'An unload listener in the analytics script', firefox: 'an unload listener' },
  { key: 'noStore', label: 'Cache-Control: no-store on the HTML', firefox: 'no-store on the HTML' },
  { key: 'socketOpen', label: 'The live stock socket left open', firefox: 'a socket left open' },
];

// The list always uses its stock socket, so in Chrome no-store alone keeps it out.
export function blockers(page, browser = 'firefox') {
  if (browser === 'chrome') return page.noStore ? ['no-store on a page that has used a socket'] : [];
  return TRAITS.filter((t) => page[t.key]).map((t) => t.firefox);
}

export const ON_RESTORE = {
  every: { label: 'Refetch the stock counts', afterMs: 0 },
  after60: { label: 'Refetch only after 60 s away', afterMs: 60_000 },
  none: { label: 'Refresh nothing', afterMs: Infinity },
  reload: { label: 'Call location.reload()', reload: true },
};

export function pressBack(page, browser = 'firefox', onRestore = 'none', count = BACKS) {
  const trips = backTrips(mulberry32(8_002), count);
  const rng = mulberry32(8_001);
  const why = blockers(page, browser);
  const how = ON_RESTORE[onRestore];
  let restored = 0;
  let ms = 0;
  let kb = 0;
  let outdated = 0;
  for (const { awayMs, changed } of trips) {
    if (why.length) {
      ms += RELOAD_MS * (0.8 + 0.4 * rng.next());
      kb += PAGE_KB;
      continue;
    }
    restored++;
    if (how.reload) {
      ms += RESTORE_MS + RELOAD_MS;
      kb += PAGE_KB;
      continue;
    }
    const refetch = awayMs > how.afterMs;
    if (refetch) kb += REFETCH_KB;
    ms += RESTORE_MS + (changed && refetch ? REFETCH_MS : 0);
    if (changed && !refetch) outdated++;
  }
  const socketClosedByBrowser = browser === 'chrome' && page.socketOpen ? restored : 0;
  return { count, restored, meanMs: ms / count, kbPer: kb / count, outdated, why, socketClosedByBrowser };
}

export const n = (x) => x.toLocaleString('en-US');
export const pct = (a, b) => `${Math.round((1000 * a) / b) / 10}%`;
export const ms = (x) => `${x >= 100 ? Math.round(x) : Math.round(x * 10) / 10} ms`;
export const kbs = (x) => `${Math.round(x * 10) / 10} KB`;

export function headline(r, onRestore) {
  if (!r.restored) return status(`Restored 0 of ${n(r.count)}. Every Back reloaded the list, ${ms(r.meanMs)} on average.`, 'bad');
  if (ON_RESTORE[onRestore].reload) return status(`Restored ${n(r.restored)} of ${n(r.count)}, then reloaded each one: ${ms(r.meanMs)} on average, and ${kbs(r.kbPer)} each.`, 'warn');
  if (r.outdated) return status(`Restored ${n(r.restored)} of ${n(r.count)}, but ${n(r.outdated)} (${pct(r.outdated, r.count)}) showed stock counts that had changed while the customer was away.`, 'warn');
  if (r.socketClosedByBrowser) return status(`Restored ${n(r.restored)} of ${n(r.count)}, with the stock socket closed on every one.`, 'warn');
  return status(`Restored ${n(r.restored)} of ${n(r.count)}, and none showed old stock. The screen settled after ${ms(r.meanMs)} on average.`, 'ok');
}

function details(r, page, browser) {
  const rows = [
    `Restored from the back/forward cache: ${n(r.restored)} of ${n(r.count)} (${pct(r.restored, r.count)})`,
    `Time until the screen stopped changing: ${ms(r.meanMs)} on average`,
    `Transfer per back navigation: ${kbs(r.kbPer)}`,
    `Showing stock that changed while away: ${n(r.outdated)}${r.restored ? '' : ', since every reload fetched fresh stock'}`,
  ];
  rows.push(r.why.length ? `Kept out of the cache by: ${r.why.join('; ')}` : 'Nothing on the page keeps it out of the cache in this browser.');
  if (r.socketClosedByBrowser) rows.push(`Chrome closed the stock socket on the way into the cache, and nothing reopens it, so stock stops updating on all ${n(r.socketClosedByBrowser)} restored pages.`);
  if (browser === 'chrome' && page.unload) rows.push('Chrome never runs the unload listener, so it blocks nothing, and its analytics beacon is never sent.');
  return `<ul class="dk-list-none dk-m-t8 dk-p-0">${rows.map((x) => `<li class="dk-p-4-0 dk-border-t">${x}</li>`).join('')}</ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: a reload takes 450 ms give or take 20% and moves 120 KB, a restore takes 10 ms, a stock refetch 150 ms and 8 KB. Customers stay away 5 s to 10 min, and stock changes every 5 minutes on average.</p>`;
}

const SELECT = 'dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink';
const ROW = 'dk-flex dk-items-center dk-gap-6 dk-mt-4 dk-pointer';

function setup(vp, fixed) {
  const id = fixed ? 'ebp-fixed' : 'ebp-broken';
  const choices = fixed
    ? Object.entries(ON_RESTORE).map(([k, o]) => `<label class="${ROW}"><input type="radio" class="dk-accent dk-flex-none" name="${id}-how" value="${k}"${k === 'every' ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">${o.label}</span></label>`).join('')
    : TRAITS.map((t) => `<label class="${ROW}"><input type="checkbox" class="dk-accent dk-flex-none" data-trait="${t.key}" checked> <span class="dk-flex-1 dk-min-w-0">${t.label}</span></label>`).join('');
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? 'The list as fixed: the analytics beacon goes on pagehide, no-store is kept for checkout and account pages, and the stock socket closes in pagehide and opens again in pageshow.'
      : 'The product list as shipped. A customer opens a product, stays a while, and presses Back. Untick what the page does to see what each thing costs.'}</p>
    <label class="dk-block dk-mt-8 dk-fs-13 dk-fw-700" for="${id}-browser">Browser</label>
    <select id="${id}-browser" data-browser class="${SELECT}"><option value="firefox">Desktop Firefox</option><option value="chrome">Chrome 155 or later, not on iOS</option></select>
    <fieldset class="dk-min-w-0 dk-m-t8 dk-p-0 dk-border-0 dk-fs-13">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">${fixed ? 'When pageshow reports persisted' : 'What the list page does'}</legend>
      ${choices}
    </fieldset>
    <div class="dk-mt-8">${btn(`Press Back ${n(BACKS)} times`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  let ran = false;
  const play = () => {
    ran = true;
    const browser = vp.querySelector('[data-browser]').value;
    const page = fixed ? FIXED_PAGE : Object.fromEntries(TRAITS.map((t) => [t.key, vp.querySelector(`[data-trait="${t.key}"]`).checked]));
    const how = fixed ? vp.querySelector(`input[name="${id}-how"]:checked`).value : 'none';
    const r = pressBack(page, browser, how);
    vp.querySelector('[data-out]').innerHTML = headline(r, how);
    vp.querySelector('[data-detail]').innerHTML = details(r, page, browser);
  };
  vp.querySelector('[data-run]').addEventListener('click', play);
  vp.querySelectorAll('input, select').forEach((el) => el.addEventListener('change', () => ran && play()));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
