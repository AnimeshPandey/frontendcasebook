import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const PRICE = 30;
export const ORDER_FEE = 3;
export const FEE_EACH = 2;
export const START = 2;
export const MAX = 8;
export const priceOf = (n) => n * PRICE + ORDER_FEE + n * FEE_EACH;

// Book chapter 43's createEagerGraph: a write recomputes each reader at once, depth first.
export function createEagerGraph() {
  const stats = { recomputes: 0, effectRuns: 0 };
  let current = null;
  const subscribe = (subs) => { if (current) subs.add(current); };
  const within = (self, fn) => { const prev = current; current = self; try { return fn(); } finally { current = prev; } };
  return {
    signal(value) {
      const subs = new Set();
      let v = value;
      return {
        get: () => { subscribe(subs); return v; },
        peek: () => v,
        set: (next) => {
          if (Object.is(next, v)) return;
          v = next;
          for (const s of [...subs]) s.recompute();
        },
      };
    },
    computed(fn) {
      const subs = new Set();
      let v;
      const self = {
        recompute() {
          stats.recomputes++;
          v = within(self, fn);
          for (const s of [...subs]) s.recompute();
        },
      };
      v = within(self, fn);
      return { get: () => { subscribe(subs); return v; } };
    },
    effect(fn) {
      const self = { recompute() { stats.effectRuns++; within(self, fn); } };
      self.recompute();
    },
    stats: () => ({ ...stats }),
    resetStats() { stats.recomputes = 0; stats.effectRuns = 0; },
  };
}

// Book chapter 43's createSignalGraph: a write marks readers stale, then effects pull in id order.
export function createPullGraph() {
  let seq = 0;
  let current = null;
  const pending = new Set();
  const stats = { recomputes: 0, effectRuns: 0 };
  const node = (kind, value, fn) => ({ id: seq++, kind, value, fn, sources: new Set(), observers: new Set(), stale: kind !== 'signal' });
  const track = (source) => {
    if (!current) return;
    current.sources.add(source);
    source.observers.add(current);
  };
  const run = (n) => {
    for (const s of n.sources) s.observers.delete(n);
    n.sources.clear();
    const prev = current;
    current = n;
    try { n.value = n.fn(); } finally { current = prev; }
    n.stale = false;
  };
  const markStale = (n) => {
    for (const o of n.observers) {
      if (o.kind === 'effect') pending.add(o);
      else if (!o.stale) { o.stale = true; markStale(o); }
    }
  };
  const flush = () => {
    while (pending.size) {
      const next = [...pending].sort((a, b) => a.id - b.id)[0];
      pending.delete(next);
      stats.effectRuns++;
      run(next);
    }
  };
  return {
    signal(value) {
      const n = node('signal', value);
      return {
        get: () => { track(n); return n.value; },
        peek: () => n.value,
        set: (v) => {
          if (Object.is(v, n.value)) return;
          n.value = v;
          markStale(n);
          flush();
        },
      };
    },
    computed(fn) {
      const n = node('computed', undefined, fn);
      return {
        get: () => {
          track(n);
          if (n.stale) { stats.recomputes++; run(n); }
          return n.value;
        },
      };
    },
    effect(fn) {
      const n = node('effect', undefined, fn);
      stats.effectRuns++;
      run(n);
    },
    stats: () => ({ ...stats }),
    resetStats() { stats.recomputes = 0; stats.effectRuns = 0; },
  };
}

export function basket(makeGraph, onShow = () => {}) {
  const g = makeGraph();
  const tickets = g.signal(START);
  const subtotal = g.computed(() => tickets.get() * PRICE);
  const fees = g.computed(() => ORDER_FEE + tickets.get() * FEE_EACH);
  const total = g.computed(() => subtotal.get() + fees.get());
  const events = [];
  g.effect(() => {
    const t = total.get();
    const n = tickets.peek();
    events.push({ tickets: n, total: t, possible: t === priceOf(n) });
    onShow(n, t);
  });
  events.length = 0;
  g.resetStats();
  return { g, tickets, total, events, changes: 0 };
}

export function change(b, delta) {
  const from = b.tickets.peek();
  const to = Math.min(MAX, Math.max(1, from + delta));
  const first = b.events.length;
  b.g.resetStats();
  b.tickets.set(to);
  if (to !== from) b.changes++;
  const sent = b.events.slice(first);
  return { from, to, ...b.g.stats(), sent, glitches: sent.filter((e) => !e.possible).length };
}

export function tally(b) {
  return { changes: b.changes, events: b.events.length, glitches: b.events.filter((e) => !e.possible).length };
}

const eur = (n) => `€${n}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function eventItem(e, i) {
  const verdict = e.possible
    ? status(`matches ${plural(e.tickets, 'ticket')}`, 'ok')
    : status(`no order of ${plural(e.tickets, 'ticket')} costs ${eur(e.total)}`, 'bad');
  return `<li class="dk-p-4-0 dk-border-t dk-break">Event ${i + 1}: ${plural(e.tickets, 'ticket')}, total ${eur(e.total)}<br><span class="dk-fs-12">${verdict}</span></li>`;
}

function report(r, t) {
  if (r.to === r.from) {
    return `<p class="dk-m-0">An order holds 1 to ${MAX} tickets, so nothing changed and nothing ran: ${plural(r.recomputes, 'recompute')}, ${plural(r.effectRuns, 'effect run')}.</p>`;
  }
  const bad = r.sent.find((e) => !e.possible);
  const end = r.sent[r.sent.length - 1].total;
  const head = `Tickets ${r.from} to ${r.to}: ${plural(r.recomputes, 'recompute')} and ${plural(r.effectRuns, 'effect run')}, so ${plural(r.sent.length, 'event')} sent.`;
  const verdict = bad
    ? status(`${r.glitches} had a total no order can have: ${eur(bad.total)} for ${plural(bad.tickets, 'ticket')}.`, 'bad')
    : status('Every total matches its ticket count.', 'ok');
  return `<p class="dk-m-0">${head} ${verdict} The screen ends on ${eur(end)}${end === priceOf(r.to) ? ', which is right' : ''}.</p>
    <p class="dk-m-t6 dk-fs-12 dk-muted">So far: ${plural(t.changes, 'change')}, ${plural(t.events, 'event')}, ${t.glitches} with an impossible total.</p>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Tickets cost ${eur(PRICE)} each, and fees are ${eur(ORDER_FEE)} an order plus ${eur(FEE_EACH)} a ticket. Subtotal and fees both read the ticket count, the total adds them, and one effect writes the total on screen and sends an event. ${fixed
      ? 'A change marks every reader stale, then the effect pulls the total, which reads both inputs first.'
      : 'A change pushes the new count to each reader at once, one after the other.'}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Add a ticket', 'data-add', true)}${btn('Remove a ticket', 'data-remove')}</div>
    <p class="dk-m-t8 dk-fs-16 dk-fw-700 dk-tabular dk-break" data-screen></p>
    <p class="dk-m-t8 dk-fs-12 dk-muted">Events sent to analytics, newest last</p>
    <ol class="dk-list-none dk-m-0 dk-p-0 dk-fs-13 dk-tabular" data-log></ol>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Press Add a ticket. The basket starts with ${plural(START, 'ticket')}.</div>`;
  const $ = (s) => vp.querySelector(s);
  const b = basket(fixed ? createPullGraph : createEagerGraph, (n, t) => {
    $('[data-screen]').textContent = `On screen: ${plural(n, 'ticket')}, total ${eur(t)}`;
  });
  const press = (delta) => {
    const r = change(b, delta);
    const shown = b.events.slice(-6);
    const offset = b.events.length - shown.length;
    $('[data-log]').innerHTML = shown.map((e, i) => eventItem(e, offset + i)).join('');
    $('[data-out]').innerHTML = report(r, tally(b));
  };
  $('[data-add]').addEventListener('click', () => press(1));
  $('[data-remove]').addEventListener('click', () => press(-1));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
