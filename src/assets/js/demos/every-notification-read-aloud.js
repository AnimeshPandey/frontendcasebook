import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const MESSAGE_MS = 1800;
export const COUNT_MS = 1200;
export const QUIET_MS = 1000;

// The book's seeded generator (mulberry32), so every replay is the same 30 minutes.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A burst about every minute, a few notifications each, under a second apart.
export function burstyEvents(next, minutes) {
  const exp = (mean) => -Math.log(1 - next()) * mean;
  const out = [];
  for (let t = exp(60000); t < minutes * 60000; t += exp(60000)) {
    let at = t;
    for (let n = 1 + Math.floor(exp(4)); n > 0; n--) out.push(Math.round((at += exp(400))));
  }
  return out.sort((a, b) => a - b);
}

export const EVENTS = burstyEvents(rng(21), 30);

export const isUrgent = (i, every) => every > 0 && (i + 1) % every === 0;

const ROUTINE = [
  (n) => `New reply on ticket ${n}`,
  (n) => `Ticket ${n} was assigned to you`,
  (n) => `New ticket ${n} from a customer`,
  (n) => `Greer commented on ticket ${n}`,
  (n) => `Ticket ${n} was closed`,
  (n) => `Elif mentioned you on ticket ${n}`,
  (n) => `Ticket ${n} was reopened`,
];
export const words = (i, every) => (isUrgent(i, every) ? `Urgent: ticket ${4400 + i} is due in 10 minutes` : ROUTINE[i % ROUTINE.length](4400 + i));

// One speech channel: polite text waits its turn, assertive text starts at once and cuts off whatever is being said.
export function speak(requests) {
  const queue = [...requests].sort((a, b) => a.at - b.at);
  const said = [];
  const waiting = [];
  let cur = null;
  const start = (r, t) => {
    cur = { ...r, start: t, end: t + r.dur, cut: false };
    said.push(cur);
  };
  let k = 0;
  for (;;) {
    const next = k < queue.length ? queue[k].at : Infinity;
    if (cur && cur.end <= next) {
      const t = cur.end;
      cur = null;
      if (waiting.length) start(waiting.shift(), t);
    } else if (next === Infinity) {
      break;
    } else {
      const r = queue[k++];
      if (r.loud && cur) {
        cur.cut = true;
        cur.end = r.at;
        cur = null;
      }
      if (cur) waiting.push(r);
      else start(r, r.at);
    }
  }
  return said;
}

const plural = (n) => `${n} new notification${n === 1 ? '' : 's'}`;

// mode: 'alert' and 'status' announce each notification; 'fixed' counts routine ones and says urgent ones.
export function plan(mode, every, events = EVENTS) {
  if (mode !== 'fixed') return events.map((at, i) => ({ at, dur: MESSAGE_MS, loud: mode === 'alert', covers: [i], text: words(i, every) }));
  const out = [];
  let batch = [];
  const count = () => {
    out.push({ at: events[batch[batch.length - 1]] + QUIET_MS, dur: COUNT_MS, loud: false, covers: batch, text: plural(batch.length) });
    batch = [];
  };
  events.forEach((at, i) => {
    if (isUrgent(i, every)) {
      out.push({ at, dur: MESSAGE_MS, loud: true, covers: [i], text: words(i, every) });
      return;
    }
    if (batch.length && at - events[batch[batch.length - 1]] >= QUIET_MS) count();
    batch.push(i);
  });
  if (batch.length) count();
  return out;
}

export function replay(mode, every = 20, events = EVENTS) {
  const said = speak(plan(mode, every, events));
  const heard = new Map();
  for (const u of said) if (!u.cut) for (const i of u.covers) heard.set(i, u);
  const urgent = events.map((_, i) => i).filter((i) => isUrgent(i, every));
  const waits = urgent.filter((i) => heard.has(i)).map((i) => heard.get(i).start - events[i]);
  const allWaits = [...heard].map(([i, u]) => u.start - events[i]);
  return {
    said,
    heard,
    announcements: said.length,
    speechS: Math.round(said.reduce((s, u) => s + u.end - u.start, 0) / 100) / 10,
    cut: said.filter((u) => u.cut).length,
    meanWaitMs: Math.round(allWaits.reduce((s, w) => s + w, 0) / allWaits.length),
    urgent: urgent.length,
    urgentHeard: waits.length,
    urgentWorstS: waits.length ? Math.round(Math.max(...waits) / 100) / 10 : 0,
    routine: events.length - urgent.length,
    routineHeard: [...heard.keys()].filter((i) => !isUrgent(i, every)).length,
  };
}

export function bursts(events = EVENTS) {
  const out = [];
  events.forEach((t, i) => {
    if (!out.length || t - events[i - 1] >= QUIET_MS) out.push([]);
    out[out.length - 1].push(i);
  });
  return out;
}

export const biggestBurst = (events = EVENTS) => bursts(events).reduce((a, b) => (b.length > a.length ? b : a));

export function transcript(run, burst, events = EVENTS) {
  const t0 = events[burst[0]];
  return run.said
    .filter((u) => u.covers.some((i) => burst.includes(i)))
    .map((u) => ({ offsetS: (u.start - t0) / 1000, text: u.text, cut: u.cut, spokeS: (u.end - u.start) / 1000, waitS: u.covers.length === 1 ? (u.start - events[u.covers[0]]) / 1000 : 0 }));
}

export function urgentOutcomes(run, every, events = EVENTS) {
  return run.said
    .filter((u) => u.covers.length === 1 && isUrgent(u.covers[0], every))
    .map((u) => ({ at: events[u.covers[0]], text: u.text, cut: u.cut, spokeS: (u.end - u.start) / 1000, waitS: (u.start - events[u.covers[0]]) / 1000, cutBy: u.cut ? run.said[run.said.indexOf(u) + 1].text : null }));
}

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;
const s1 = (x) => `${x.toFixed(1)} s`;

function summary(r, mode) {
  const urgent = `${r.urgentHeard} of ${r.urgent} urgent notifications ${r.urgentHeard === 1 ? 'was' : 'were'} heard to the end`;
  if (mode === 'alert') return `${status(`${r.announcements} announcements, and ${r.cut} were cut off by the next one.`, 'bad')} ${status(`${urgent}.`, r.urgentHeard < r.urgent ? 'bad' : 'ok')}`;
  if (mode === 'status') return `${status(`${r.announcements} announcements and ${s1(r.speechS)} of speech, each waiting its turn.`, 'bad')} ${urgent}, ${status(`the slowest ${s1(r.urgentWorstS)} after it arrived.`, r.urgentWorstS > 2 ? 'bad' : 'ok')}`;
  return `${status(`${r.announcements} announcements and ${s1(r.speechS)} of speech, ${r.cut} cut off.`, r.cut ? 'warn' : 'ok')} ${status(`${urgent}${r.urgentWorstS < 0.1 ? ', each as soon as it arrived' : `, the slowest ${s1(r.urgentWorstS)} after it arrived`}.`, r.urgentHeard < r.urgent ? 'bad' : 'ok')} ${r.routineHeard} of ${r.routine} routine ones were counted aloud${r.routineHeard < r.routine ? '; the rest are only in the panel' : ''}.`;
}

function outcome(l) {
  if (l.cut) return status(l.spokeS < 0.1 ? 'cut off at once' : `cut off after ${s1(l.spokeS)}`, 'bad') + (l.cutBy ? ` by "${l.cutBy}"` : '');
  return status('heard to the end', 'ok') + (l.waitS >= 0.1 ? `, ${s1(l.waitS)} after it arrived` : '');
}

const item = (lead, l) => `<li class="dk-p-4-0 dk-border-t dk-break"><span class="dk-tabular dk-muted">${lead}</span> <span${l.text.startsWith('Urgent') ? ' class="dk-fw-700"' : ''}>"${l.text}"</span>: ${outcome(l)}</li>`;

const select = (attr, options) => `<select class="dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink" ${attr}>${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`;

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${EVENTS.length} notifications reach a help desk's panel in 30 minutes, in ${bursts().length} bursts. ${fixed
      ? `Routine ones go into a polite region as one count, once ${QUIET_MS / 1000} s passes with no new one. Urgent ones go into an assertive region, word for word.`
      : 'The panel puts each notification into its live region as it arrives.'}</p>
    ${fixed ? '' : `<label class="dk-block dk-mt-8 dk-fs-13">Each notification goes into${select('data-mode', [['alert', 'role="alert" (assertive)'], ['status', 'role="status" (polite)']])}</label>`}
    <label class="dk-block dk-mt-8 dk-fs-13">Urgent notifications${select('data-every', [['20', '1 in 20'], ['10', '1 in 10']])}</label>
    <div class="dk-mt-8">${btn('Replay the 30 minutes', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div data-detail hidden>
      <p class="dk-m-t8 dk-fs-13 dk-fw-600">The urgent ones</p>
      <ol class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-urgent></ol>
      <p class="dk-m-t10 dk-fs-13 dk-fw-600" data-title></p>
      <ol class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-log></ol>
    </div>`;
  const $ = (sel) => vp.querySelector(sel);
  $('[data-run]').addEventListener('click', () => {
    const mode = fixed ? 'fixed' : $('[data-mode]').value;
    const every = Number($('[data-every]').value);
    const r = replay(mode, every);
    const burst = biggestBurst();
    $('[data-out]').innerHTML = summary(r, mode);
    $('[data-urgent]').innerHTML = urgentOutcomes(r, every).map((u) => item(clock(u.at), u)).join('');
    $('[data-title]').textContent = `What it said in the biggest burst, at ${clock(EVENTS[burst[0]])}: ${burst.length} notifications in ${s1((EVENTS[burst[burst.length - 1]] - EVENTS[burst[0]]) / 1000)}`;
    $('[data-log]').innerHTML = transcript(r, burst).map((l) => item(`+${s1(l.offsetS)}`, l)).join('');
    $('[data-detail]').hidden = false;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
