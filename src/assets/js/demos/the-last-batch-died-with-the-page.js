import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const VISITS = 10000;
export const SEED = 7;
export const EVERY_S = 10;
export const HIDDEN_AT_S = 36;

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

// The book's model, same draws, so the counts match chapter 52.
export function deliverOnPagehide(rng, sessions, transport) {
  let lost = 0;
  for (let i = 0; i < sessions; i++) {
    const latencyMs = rng.int(20, 300);
    const teardownMs = rng.int(0, 100);
    if (transport === 'fetch' && latencyMs > teardownMs) lost++;
  }
  return { sessions, lost };
}

export const EVENTS = [
  { at: 0, name: 'page_view' },
  { at: 8, name: 'scroll 25%' },
  { at: 17, name: 'scroll 50%' },
  { at: 26, name: 'scroll 75%' },
  { at: 33, name: 'scroll 100%' },
  { at: 34, name: 'read_to_end' },
  { at: 36, name: 'time_on_page' },
];

export function batches(events = EVENTS, every = EVERY_S, hiddenAt = HIDDEN_AT_S) {
  const out = [];
  for (const e of events) {
    const sentAt = Math.min((Math.floor(e.at / every) + 1) * every, hiddenAt);
    let b = out.find((x) => x.sentAt === sentAt);
    if (!b) out.push((b = { sentAt, last: sentAt === hiddenAt, events: [] }));
    b.events.push(e.name);
  }
  return out;
}

export function endVisits({ fixed, phone }, visits = VISITS, rng = mulberry32(SEED)) {
  const r = { visits, arrived: 0, cancelled: 0, unsent: 0, each: [] };
  for (let i = 0; i < visits; i++) {
    const needMs = rng.int(20, 300);
    const teardownMs = rng.int(0, 100);
    const fate = fixed ? 'arrived' : phone ? 'unsent' : needMs > teardownMs ? 'cancelled' : 'arrived';
    r[fate]++;
    r.each.push({ needMs, teardownMs, fate });
  }
  const lastSize = batches().find((b) => b.last).events.length;
  r.eventsLost = (r.cancelled + r.unsent) * lastSize;
  r.events = visits * EVENTS.length;
  return r;
}

export const n = (x) => x.toLocaleString('en-US');
export const pct = (a, b) => `${((100 * a) / b).toFixed(1)}%`;

function lastStep(v, fixed, phone) {
  const leave = phone ? 'switches to another app' : 'follows a link to another site';
  if (fixed && phone) return `At ${HIDDEN_AT_S} s the reader ${leave}. On visibilitychange to hidden, a beacon hands the batch to the browser, which sends it. Closing the browser later from the app switcher fires nothing, and nothing is left to send.`;
  if (fixed) return `At ${HIDDEN_AT_S} s the reader ${leave}. On visibilitychange to hidden, a beacon hands the batch to the browser. The page is torn down after ${v.teardownMs} ms, and the browser finishes the request at ${v.needMs} ms.`;
  if (phone) return `At ${HIDDEN_AT_S} s the reader ${leave}, and the script ignores visibilitychange. Later the browser is closed from the app switcher. No unload handler runs, so the batch is never sent.`;
  return `At ${HIDDEN_AT_S} s the reader ${leave}, and unload starts a plain fetch with the batch. It needs ${v.needMs} ms, and the page is torn down after ${v.teardownMs} ms.`;
}

const FATE = { arrived: ['Arrived', 'ok'], cancelled: ['Cancelled with the page', 'bad'], unsent: ['Never sent', 'bad'] };

function trace(r, k, fixed, phone) {
  const v = r.each[k];
  const rows = batches().map((b) => b.last
    ? `<li class="dk-p-4-0 dk-border-t dk-border-b"><span class="dk-fw-600">${b.sentAt} s</span>: ${b.events.join(', ')}. ${lastStep(v, fixed, phone)} ${status(FATE[v.fate][0], FATE[v.fate][1])}</li>`
    : `<li class="dk-p-4-0 dk-border-t"><span class="dk-fw-600">${b.sentAt} s</span>: ${b.events.join(', ')}, sent while the page is open. ${status('Arrived', 'ok')}</li>`).join('');
  return `
    <p class="dk-m-t10 dk-fs-12 dk-muted">Visit ${n(k + 1)} of ${n(r.visits)}, batch by batch:</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${rows}</ul>
    <ul class="dk-list-none dk-m-t10 dk-p-0">
      <li class="dk-p-4-0 dk-border-t">Last batches that arrived: ${n(r.arrived)} of ${n(r.visits)}</li>
      <li class="dk-p-4-0 dk-border-t">Cancelled when the page was torn down: ${n(r.cancelled)}</li>
      <li class="dk-p-4-0 dk-border-t">Never sent, because unload never ran: ${n(r.unsent)}</li>
      <li class="dk-p-4-0 dk-border-t dk-border-b">Events lost: ${n(r.eventsLost)} of ${n(r.events)}${r.eventsLost ? ', all of them from the last batch' : ''}</li>
    </ul>
    <p class="dk-m-t8 dk-fs-12 dk-muted">Made-up timings from the book's model: each request needs 20 to 300 ms, and the page is torn down 0 to 100 ms after the handler runs.</p>`;
}

function summary(r, phone) {
  const lost = r.cancelled + r.unsent;
  if (!lost) return `${status(`0 of ${n(r.visits)} last batches were lost.`, 'ok')} The dashboard counts all ${n(r.visits)} readers who reached the end.`;
  const why = phone ? 'No unload handler ran, so the' : 'The';
  return `${status(`${n(lost)} of ${n(r.visits)} last batches were lost (${pct(lost, r.visits)}).`, 'bad')} ${why} dashboard counts ${n(r.arrived)} of the ${n(r.visits)} readers who reached the end.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">An article page records events as each reader scrolls, and sends them in a batch every ${EVERY_S} seconds. Every reader reaches the end and leaves at ${HIDDEN_AT_S} s. ${fixed
      ? 'What is left goes when visibilitychange reports hidden, in a beacon the browser delivers after the page is gone.'
      : 'What is left goes from an unload handler, in a plain fetch that belongs to the page. This browser still runs unload handlers when a reader follows a link.'}</p>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-phone> <span class="dk-flex-1 dk-min-w-0">On a phone: the reader switches to another app, and closes the browser from the app switcher later</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn(`End ${n(VISITS)} visits`, 'data-run', true)}${btn('Follow the next visit', 'data-next')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const phoneBox = vp.querySelector('[data-phone]');
  let r = null;
  let k = 0;
  const play = () => {
    const phone = phoneBox.checked;
    r = endVisits({ fixed, phone });
    out.innerHTML = summary(r, phone);
    detail.innerHTML = trace(r, k, fixed, phone);
  };
  vp.querySelector('[data-run]').addEventListener('click', () => {
    k = 0;
    play();
  });
  vp.querySelector('[data-next]').addEventListener('click', () => {
    if (r) k = (k + 1) % VISITS;
    play();
  });
  phoneBox.addEventListener('change', () => r && play());
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
