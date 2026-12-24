import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const MATCHING = 12000;
export const DAY = 86400;
export const JOB = 600;
export const PAGE = 50;
export const FETCH_WAIT = 72;
export const RUNS = 100;
export const SEED = 1221;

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
  };
}

// The book's model, same draws, so the counts match chapter 122.
export function selection(rng) {
  const leave = Array.from({ length: MATCHING }, () => -DAY * Math.log(1 - rng.next()));
  const enter = [];
  for (let t = -DAY * Math.log(1 - rng.next()) / MATCHING; t < JOB + FETCH_WAIT; t += (-DAY * Math.log(1 - rng.next())) / MATCHING) enter.push({ at: t, pos: rng.next() });
  return { leave, enter };
}
export const selections = (rng, n) => Array.from({ length: n }, () => selection(rng));

export const SELECT = [
  { mode: 'page', wait: 0 },
  { mode: 'ids', wait: FETCH_WAIT },
  { mode: 'filter', wait: 0 },
  { mode: 'snapshot', wait: 0 },
];

export function bulkEdit(ss, p) {
  let missed = 0;
  let stale = 0;
  let unseen = 0;
  for (const s of ss) {
    s.leave.forEach((leave, i) => {
      const at = p.wait + (JOB * i) / MATCHING;
      const matches = leave > at;
      if (p.mode === 'page' && i >= PAGE && matches) missed++;
      if (p.mode === 'ids' && !matches) stale++;
    });
    if (p.mode === 'filter') for (const e of s.enter) if (e.at < JOB * e.pos) unseen++;
  }
  const per = (x) => x / ss.length;
  return { missed: per(missed), stale: per(stale), unseen: per(unseen), wait: p.wait };
}

// One run ticket by ticket: what the job wrote, against the 12,000 Quinta confirmed.
export function reassign(s, mode) {
  const wait = mode === 'ids' ? FETCH_WAIT : 0;
  const r = { mode, wait, confirmed: MATCHING, changed: 0, unseen: 0, stale: 0, missed: 0, skipped: 0, silent: 0, examples: [] };
  const note = (x) => r.examples.length < 3 && r.examples.push(x);
  s.leave.forEach((leave, i) => {
    const at = wait + (JOB * i) / MATCHING;
    const matches = leave > at;
    if (mode === 'page') {
      if (i < PAGE) r.changed++;
      else if (matches) r.missed++;
    } else if (mode === 'ids') {
      r.changed++;
      if (!matches) { r.stale++; note({ ticket: i + 1, changedAt: leave, at }); }
    } else if (matches) r.changed++;
    else if (mode === 'filter') r.silent++;
    else { r.skipped++; note({ ticket: i + 1, changedAt: leave, at }); }
  });
  if (mode === 'filter') for (const e of s.enter) if (e.at < JOB * e.pos) { r.unseen++; r.changed++; note({ joinedAt: e.at, at: JOB * e.pos }); }
  return r;
}

export function runAll(seed = SEED, n = RUNS) {
  const rng = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const s = selection(rng);
    return Object.fromEntries(SELECT.map((p) => [p.mode, reassign(s, p.mode)]));
  });
}

export function summary(runs, mode) {
  const rs = runs.map((r) => r[mode]);
  const mean = (k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
  return { unseen: mean('unseen'), stale: mean('stale'), missed: mean('missed'), skipped: mean('skipped'), maxOff: Math.max(...rs.map((r) => Math.abs(r.changed - MATCHING))) };
}

const n = (x) => x.toLocaleString('en-US');
const one = (x) => (Number.isInteger(x) ? n(x) : x.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SENDS = [
  ['filter', 'The filter, run again by each batch'],
  ['ids', 'Every id, fetched by the browser first (240 pages)'],
  ['page', 'The 50 ids on the page she is looking at'],
];
let cache = null;
const all = () => (cache ||= runAll());

function exampleList(r) {
  if (!r.examples.length) return '';
  const line = (x) => {
    if (x.joinedAt !== undefined) return `A ticket that joined the filter ${clock(x.joinedAt)} after she confirmed, reassigned by the batch at ${clock(x.at)}`;
    if (r.mode === 'ids') return `Ticket ${n(x.ticket)} of her 12,000: changed by someone else at ${clock(x.changedAt)}, reassigned anyway at ${clock(x.at)}`;
    return `Ticket ${n(x.ticket)} of her 12,000: changed by someone else at ${clock(x.changedAt)}, skipped at ${clock(x.at)} and listed`;
  };
  return `<ul class="dk-list-none dk-m-t8 dk-p-0 dk-fs-12 dk-fw-400 dk-muted">${r.examples.map((x) => `<li class="dk-p-4-0 dk-border-t">${line(x)}</li>`).join('')}</ul>`;
}

function result(k, mode) {
  const runs = all();
  const r = runs[k][mode];
  const s = summary(runs, mode);
  const head = `<p class="dk-m-0 dk-fw-600">Run ${k + 1} of ${RUNS}</p>`;
  if (mode === 'page') return `${head}
    <p class="dk-m-t6">The page sent the ${PAGE} ids it had loaded, and the job reported ${n(r.changed)} reassigned.</p>
    <p class="dk-m-t6">${status(`${n(r.missed)} tickets she meant to move stayed in Billing.`, 'bad')}</p>
    <p class="dk-m-t8 dk-fs-12">All ${RUNS} runs: ${n(Math.round(s.missed))} tickets missed per run.</p>`;
  if (mode === 'ids') return `${head}
    <p class="dk-m-t6">The browser fetched 240 pages of ${PAGE} ids, which took ${FETCH_WAIT} seconds, and sent all ${n(r.confirmed)}. The job reported ${n(r.changed)} reassigned.</p>
    <p class="dk-m-t6">${status(`${n(r.stale)} of them had already been changed by someone else, so they no longer matched, and were reassigned anyway.`, 'bad')}</p>
    ${exampleList(r)}
    <p class="dk-m-t8 dk-fs-12">All ${RUNS} runs: ${one(s.stale)} such tickets per run.</p>`;
  if (mode === 'filter') return `${head}
    <p class="dk-m-t6">Quinta confirmed ${n(r.confirmed)} tickets. The job reported ${n(r.changed)} reassigned.</p>
    <p class="dk-m-t6">${status(`${n(r.unseen)} of them she never saw: they joined the filter while the job ran.`, 'bad')}</p>
    <p class="dk-m-t6">${status(`${n(r.silent)} she did see had left the filter, and were skipped without a word.`, 'warn')}</p>
    ${exampleList(r)}
    <p class="dk-m-t8 dk-fs-12">All ${RUNS} runs: ${one(s.unseen)} unseen tickets per run, and the reported total was never more than ${s.maxOff} away from ${n(MATCHING)}.</p>`;
  return `${head}
    <p class="dk-m-t6">Quinta confirmed ${n(r.confirmed)} tickets. The job reassigned ${n(r.changed)} and skipped ${n(r.skipped)}.</p>
    <p class="dk-m-t6">${status(`${r.unseen} tickets she never saw, and ${r.stale} reassigned after someone else had changed them.`, 'ok')}</p>
    <p class="dk-m-t8 dk-p-8 dk-border dk-r-6 dk-bg-surface-2">The report she sees: "${n(r.changed)} reassigned; ${n(r.skipped)} no longer matched and were left as they were."</p>
    ${exampleList(r)}
    <p class="dk-m-t8 dk-fs-12">All ${RUNS} runs: ${one(s.unseen)} unseen and ${one(s.stale)} changed after leaving, with ${one(s.skipped)} tickets per run skipped and listed.</p>`;
}

function setup(vp, fixed, state) {
  const radios = SENDS.map(([v, label]) => `<label class="dk-flex dk-items-center dk-gap-6 dk-pointer dk-p-2-0"><input type="radio" name="sa-send" value="${v}"${state.send === v ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">${label}</span></label>`).join('');
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Quinta filters the helpdesk to open, unassigned tickets in the Billing queue: ${n(MATCHING)} of them. She presses Select all, picks the overflow team and confirms. The job takes 10 minutes, and other people edit each ticket about once a day. ${fixed
      ? 'The server pins the matching ids when she confirms, and each batch checks each ticket still matches before it writes.'
      : 'Choose what Select all sends to the job.'}</p>
    ${fixed ? '' : `<fieldset class="dk-min-w-0 dk-m-t8 dk-p-0 dk-border-0 dk-fs-13 dk-accent"><legend class="dk-fw-600 dk-p-0">What Select all sends</legend>${radios}</fieldset>`}
    <div class="dk-mt-8">${btn('Run the reassign', 'data-run', true)}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15 dk-break" data-out role="status"></div>`;
  const out = vp.querySelector('[data-out]');
  const show = () => { out.innerHTML = result(state.run, fixed ? 'snapshot' : state.send); };
  vp.querySelector('[data-run]').addEventListener('click', () => { state.run = (state.run + 1) % RUNS; show(); });
  for (const radio of vp.querySelectorAll('[name="sa-send"]')) radio.addEventListener('change', () => { state.send = radio.value; if (state.run >= 0) show(); });
  if (state.run >= 0) show();
}

export function initDemo(root) {
  const state = { run: -1, send: 'filter' };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false, state),
    renderFixed: (vp) => setup(vp, true, state),
  });
}
