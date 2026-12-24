import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// at: ms after the question when this airline's row lands.
export const ROWS = [
  { id: 'a', at: 600, flight: '09:15, 1 stop', fare: 248 },
  { id: 'b', at: 1100, flight: '07:05, direct', fare: 286 },
  { id: 'c', at: 1700, flight: '12:40, 1 stop', fare: 231 },
  { id: 'd', at: 2200, flight: '18:20, direct', fare: 305 },
  { id: 'e', at: 2900, flight: '06:30, 2 stops', fare: 219 },
  { id: 'f', at: 3500, flight: '14:10, direct', fare: 262 },
  { id: 'g', at: 4200, flight: '10:55, 1 stop', fare: 240 },
  { id: 'h', at: 4800, flight: '20:05, direct', fare: 279 },
  { id: 'i', at: 5600, flight: '16:45, 1 stop', fare: 226 },
  { id: 'j', at: 6300, flight: '11:30, direct', fare: 298 },
  { id: 'k', at: 7100, flight: '08:10, direct', fare: 189 },
  { id: 'l', at: 7900, flight: '13:25, 1 stop', fare: 254 },
];
export const ASKED = 12;
export const DONE_AT = 8000;
export const CLICK_MS = 500;
export const MOMENTS = Array.from({ length: 15 }, (_, i) => 1000 + i * 500);

const byFare = (a, b) => a.fare - b.fare;
const best = () => [...ROWS].sort(byFare)[0];
export const arrived = (now) => ROWS.filter((r) => r.at <= now);

export function view(mode, sortAt, now) {
  const here = arrived(now);
  const done = now >= DONE_AT;
  const plain = (row) => ({ row, later: false });
  let entries;
  if (now < sortAt) entries = here.map(plain);
  else if (mode === 'broken') entries = [...here].sort(byFare).map(plain);
  else entries = [...here.filter((r) => r.at <= sortAt).sort(byFare).map(plain), ...here.filter((r) => r.at > sortAt).map((row) => ({ row, later: true }))];
  const low = here.length ? [...here].sort(byFare)[0].id : null;
  return { entries, done, count: here.length, sorted: now >= sortAt, low, label: mode === 'broken' || done ? 'Cheapest' : 'Lowest so far' };
}

// Sorts on deciding, waits for a Cheapest label, clicks that spot later.
export function decide(mode, at) {
  const times = [at, ...ROWS.map((r) => r.at), DONE_AT].filter((t) => t >= at).sort((x, y) => x - y);
  const readAt = times.find((t) => { const v = view(mode, at, t); return v.low && v.label === 'Cheapest'; });
  const seen = view(mode, at, readAt);
  const pos = seen.entries.findIndex((e) => e.row.id === seen.low);
  const clickAt = readAt + CLICK_MS;
  const read = seen.entries[pos].row;
  const booked = view(mode, at, clickAt).entries[pos].row;
  return { at, readAt, clickAt, pos, count: seen.count, read, booked, moved: booked.id !== read.id, over: booked.fare - best().fare, waited: readAt - at };
}
export const replay = (mode) => MOMENTS.map((t) => decide(mode, t));
export function tally(runs) {
  return {
    moments: runs.length,
    dearer: runs.filter((r) => r.over > 0).length,
    maxOver: Math.max(...runs.map((r) => r.over)),
    moved: runs.filter((r) => r.moved).length,
    maxWait: Math.max(...runs.map((r) => r.waited)),
    meanWait: runs.reduce((n, r) => n + r.waited, 0) / runs.length,
  };
}

const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const secs = (ms) => `${(ms / 1000).toFixed(1)} seconds`;
const name = (r) => `${r.flight}, €${r.fare}`;

export function outcome(p) {
  const b = best();
  const start = p.waited
    ? `Decided at ${sec(p.at)}, saw Lowest so far, and waited ${sec(p.waited)} for Cheapest. Read ${name(p.read)} at ${sec(p.readAt)}, with ${p.count} of ${ASKED} airlines in.`
    : `Decided at ${sec(p.at)} and read ${name(p.read)}, marked Cheapest, with ${p.count} of ${ASKED} airlines in.`;
  const click = p.moved
    ? `A new row was sorted in above it, so the click at ${sec(p.clickAt)} booked ${name(p.booked)}, a flight they never read.`
    : `The click at ${sec(p.clickAt)} booked it.`;
  const cost = p.over ? `The ${b.flight.replace(',', '')} flight for €${b.fare} landed at ${sec(b.at)}: €${p.over} more than needed.` : `It is the cheapest of all ${ASKED}.`;
  return `${start} ${click} ${cost}`;
}

export function summary(mode) {
  const t = tally(replay(mode));
  const waits = t.maxWait ? ` Waiting for Cheapest took up to ${sec(t.maxWait)}, ${sec(t.meanWait)} on average.` : '';
  return `Replaying all ${t.moments} moments from 1 s to 8 s: ${t.dearer} booked a dearer flight${t.dearer ? `, up to €${t.maxOver} more` : ''}, and ${t.moved} clicks landed on a row that had just moved.${waits}`;
}

function table(mode, v, mark) {
  const fixed = mode === 'fixed';
  const caption = fixed ? `${v.count} of ${ASKED} airlines answered${v.done ? '' : ', more arriving'}` : 'Flights, Lisbon to Oslo';
  const later = v.entries.some((e) => e.later);
  const sort = v.sorted ? ` aria-sort="${later ? 'other' : 'ascending'}"` : '';
  const cell = 'dk-p-4-6 dk-border-b dk-break dk-text-left';
  const row = (e, i) => {
    const m = mark(e, i);
    const tag = e.row.id === v.low ? ` <span class="dk-fs-11 dk-fw-700 ${v.label === 'Cheapest' ? 'dk-ok' : 'dk-warn'}">${v.label}${fixed && v.done ? ` of ${ASKED}` : ''}</span>` : '';
    return `<tr${m.hl ? ' class="dk-bg-surface-2"' : ''}><td class="${cell}">${e.row.flight}${e.later ? ' <span class="dk-fs-11 dk-muted">new</span>' : ''}${m.text ? `<br><span class="dk-fs-11 dk-fw-700">${m.text}</span>` : ''}</td><td class="${cell}">€${e.row.fare}${tag}</td></tr>`;
  };
  const rows = v.entries.map((e, i) => ({ e, i }));
  const kept = rows.filter((x) => !x.e.later).map((x) => row(x.e, x.i)).join('');
  const after = rows.filter((x) => x.e.later).map((x) => row(x.e, x.i)).join('');
  return `<table class="dk-w-full dk-collapse dk-fs-13 dk-tabular" aria-busy="${fixed && !v.done}">
    <caption class="dk-text-left dk-fs-12 dk-muted dk-p-4-0">${caption}</caption>
    <thead><tr><th scope="col" class="${cell} dk-fw-600">Flight</th><th scope="col" class="${cell} dk-fw-600"${sort}>Fare</th></tr></thead>
    <tbody>${kept}</tbody>${after ? `<tbody><tr><th scope="rowgroup" colspan="2" class="${cell} dk-fs-12 dk-muted dk-fw-600">Arrived after you sorted</th></tr>${after}</tbody>` : ''}
  </table>`;
}

function marker(p, now) {
  return (e, i) => {
    const bits = [];
    if (now >= p.readAt && e.row.id === p.read.id) bits.push(`read at ${sec(p.readAt)}`);
    const pointer = now >= p.readAt && now < p.clickAt && i === p.pos;
    if (pointer) bits.push('pointer here');
    const booked = now >= p.clickAt && e.row.id === p.booked.id;
    if (booked) bits.push(`booked at ${sec(p.clickAt)}`);
    return { hl: pointer || booked, text: bits.join(', ') };
  };
}

function setup(vp, mode, state) {
  clearTimeout(state.timer);
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The assistant asks ${ASKED} airlines for a Lisbon to Oslo fare, and each answer adds a row. ${fixed
      ? 'Sort orders the rows already there, later rows wait below marked new, and Cheapest appears only when the assistant says every airline has answered.'
      : 'The table re-sorts on every new row, and Cheapest marks the lowest fare that has arrived so far.'}</p>
    <p class="dk-m-t8 dk-fs-13 dk-lh-15">The scripted person sorts by fare when they decide, reads the row marked Cheapest, and clicks that spot ${CLICK_MS / 1000} s later.</p>
    <div class="dk-flex dk-wrap dk-items-center dk-gap-8 dk-mt-8">
      <label class="dk-fs-13" for="sbtlr-at">Decide at <output for="sbtlr-at" data-at-out>${sec(state.at)}</output></label>
      <input id="sbtlr-at" class="dk-accent dk-flex-1 dk-min-w-0" type="range" min="1000" max="8000" step="500" value="${state.at}" aria-valuetext="${secs(state.at)}" data-at>
    </div>
    <div class="dk-mt-8">${btn('Play the run', 'data-run', true)}</div>
    <div class="dk-mt-8" data-table></div>
    <div data-after></div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Pick a moment, then press Play the run.</div>`;
  const $ = (s) => vp.querySelector(s);
  const draw = (v, mark) => { $('[data-table]').innerHTML = table(mode, v, mark); };
  draw(view(mode, Infinity, 0), () => ({ hl: false, text: '' }));
  $('[data-at]').addEventListener('input', (ev) => {
    state.at = Number(ev.target.value);
    $('[data-at-out]').textContent = sec(state.at);
    ev.target.setAttribute('aria-valuetext', secs(state.at));
  });
  $('[data-run]').addEventListener('click', () => {
    clearTimeout(state.timer);
    $('[data-after]').innerHTML = '';
    const p = decide(mode, state.at);
    const end = Math.max(p.clickAt, DONE_AT);
    const times = [...new Set([0, ...ROWS.map((r) => r.at), DONE_AT, p.at, p.readAt, p.clickAt])].filter((t) => t <= end).sort((x, y) => x - y);
    const said = summary(mode);
    const tone = tally(replay(mode)).dearer ? 'bad' : 'ok';
    const frame = (now) => {
      const v = view(mode, p.at, now);
      draw(v, marker(p, now));
      if (now === end) {
        $('[data-out]').innerHTML = `<p class="dk-m-0">${outcome(p)}</p><p class="dk-m-t6">${status(said, tone)}</p>`;
        if (fixed && v.entries.some((e) => e.later)) {
          $('[data-after]').innerHTML = `<div class="dk-mt-8">${btn(`Sort all ${ASKED}`, 'data-sortall')}</div>`;
          $('[data-sortall]').addEventListener('click', () => draw(view(mode, end, end), marker(p, end)));
        }
      } else if (now === p.clickAt) $('[data-out]').innerHTML = `<p class="dk-m-0">${outcome(p)}</p>`;
    };
    if (PRM) return frame(end);
    $('[data-out]').textContent = 'Playing the run: rows arrive as each airline answers.';
    let i = 0;
    const step = () => {
      frame(times[i]);
      i += 1;
      if (i < times.length) state.timer = setTimeout(step, times[i] - times[i - 1]);
    };
    step();
  });
}

export function initDemo(root) {
  const state = { at: 3000, timer: 0 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', state),
    renderFixed: (vp) => setup(vp, 'fixed', state),
  });
}
