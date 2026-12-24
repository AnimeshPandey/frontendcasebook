import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Port of the book's chapter 104 model; same seeds, so it prints the book's numbers.
export const INSTALLS = 20000;
export const RELEASE_DAYS = 14;
export const DAYS = 180;
export const PROMPT_AFTER = 3;
export const PROMPT_ACCEPT = 0.08;
export const MAX_BEHIND = 2;
export const HABITS = [
  { rate: 0.7, label: 'Restart daily', of: '40%' },
  { rate: 1 / 7, label: 'Restart weekly', of: '40%' },
  { rate: 1 / 45, label: 'Restart about every 45 days', of: '20%' },
];
export const POLICIES = {
  restart: 'Install on the next restart',
  ask: 'Also ask to restart 3 days after a release',
  block: 'Also block versions more than 2 releases behind',
};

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

export function restartHabits(next, n) {
  const h = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = next();
    h[i] = r < 0.4 ? 0 : r < 0.8 ? 1 : 2;
  }
  return h;
}

export function simulate(policy, installs = INSTALLS) {
  const habit = restartHabits(mulberry32(1040), installs);
  const rate = Float64Array.from(habit, (h) => HABITS[h].rate);
  const next = mulberry32(1041);
  const v = new Int32Array(installs);
  const releases = Math.floor((DAYS - 1) / RELEASE_DAYS) + 1;
  const behind = new Int32Array(releases);
  const onLatest = [0, 0, 0];
  const windowByDay = [];
  let latestSum = 0;
  let oldest = 0;
  let forced = 0;
  let firstRelease = 0;
  for (let d = 0; d < DAYS; d++) {
    const latest = Math.floor(d / RELEASE_DAYS);
    const since = d - latest * RELEASE_DAYS;
    for (let i = 0; i < installs; i++) {
      if (v[i] === latest) continue;
      if (next() < rate[i]) v[i] = latest;
      else if (policy !== 'restart' && since >= PROMPT_AFTER && next() < PROMPT_ACCEPT) v[i] = latest;
      else if (policy === 'block' && latest - v[i] > MAX_BEHIND) {
        v[i] = latest;
        if (d >= DAYS / 2) forced++;
      }
    }
    if (d < DAYS / 2) continue;
    behind.fill(0);
    for (let i = 0; i < installs; i++) {
      const k = latest - v[i];
      behind[k]++;
      if (k === 0) onLatest[habit[i]]++;
      if (k > oldest) oldest = k;
    }
    latestSum += behind[0] / installs;
    let sum = 0;
    let w = 0;
    while ((sum += behind[w]) / installs < 0.995) w++;
    windowByDay.push(w + 1);
    if (d === DAYS - 1) firstRelease = behind[latest];
  }
  const days = DAYS / 2;
  const perHabit = [0, 1, 2].map((h) => habit.filter((x) => x === h).length * days);
  return {
    policy,
    latestShare: latestSum / days,
    oldestBehind: oldest,
    window: Math.max(...windowByDay),
    windowByDay,
    forced,
    forcedPer1000: ((forced / installs) * 1000) / (days / 30),
    latestByHabit: onLatest.map((n, h) => n / perHabit[h]),
    onFirstRelease: firstRelease,
    releases,
  };
}

const cache = new Map();
export function run(policy) {
  if (!cache.has(policy)) cache.set(policy, simulate(policy));
  return cache.get(policy);
}

export const pct = (x) => `${(x * 100).toFixed(1)}%`;
const n = (x) => x.toLocaleString('en-US');

export function headline(r) {
  if (r.policy === 'restart')
    return { text: `${pct(r.latestShare)} of installs ran the latest version on an average day, and the API had to support ${r.window} versions to serve 99.5% of them.`, tone: 'bad' };
  return { text: `${pct(r.latestShare)} ran the latest version, and the API had to support ${r.window} versions, at ${r.forcedPer1000.toFixed(1)} forced updates per 1,000 installs a month.`, tone: 'ok' };
}

function figures(r) {
  const rows = [
    ['On the latest version, average day', pct(r.latestShare)],
    ['Oldest version still running', `${r.oldestBehind} releases behind`],
    ['Versions the API must support for 99.5%', String(r.window)],
    ['Forced updates per 1,000 installs a month', r.forcedPer1000.toFixed(1)],
  ];
  return `<ul class="dk-list-none dk-m-t10 dk-p-0">${rows.map(([k, val]) => `<li class="dk-flex dk-wrap dk-between dk-gap-4-12 dk-p-4-0 dk-border-t"><span class="dk-min-w-0">${k}</span><strong class="dk-tabular">${val}</strong></li>`).join('')}</ul>`;
}

function chart(r, bad) {
  const w = r.windowByDay;
  const top = Math.max(...w);
  const at = 90 + w.indexOf(top);
  const last = 90 + w.length - 1;
  const label = w.every((x) => x === top)
    ? `The API had to support ${top} versions on every day from day 90 to day ${last}.`
    : `The API had to support ${w[0]} versions on day 90, ${top} on day ${at} and ${w[w.length - 1]} on day ${last}.`;
  const bars = w.map((x) => `<span class="dk-flex-1 dk-min-w-0 dk-flex dk-col dk-justify-end dk-h-full"><span class="dk-block ${bad ? 'dk-bg-critical' : 'dk-bg-ok'}" data-h="${((x / r.releases) * 100).toFixed(1)}"></span></span>`).join('');
  return `<p class="dk-m-t12 dk-fw-600">Versions the API must support, day 90 to day 179</p>
    <div class="dk-flex dk-h-72 dk-mt-4 dk-border-b dk-overflow-hidden" role="img" aria-label="${label}">${bars}</div>
    <p class="dk-m-t4 dk-fs-12 dk-muted">${label} The chart's top is ${r.releases}, every release so far.</p>`;
}

function habits(r) {
  return `<p class="dk-m-t12 dk-fw-600">Days on the latest version, by restart habit</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0">${HABITS.map((h, i) => `<li class="dk-p-4-0"><span class="dk-flex dk-wrap dk-between dk-gap-4-12"><span class="dk-min-w-0">${h.label} (${h.of} of installs)</span><strong class="dk-tabular">${pct(r.latestByHabit[i])}</strong></span>
      <span class="dk-block dk-h-8 dk-mt-2 dk-r-4 dk-bg-surface-2 dk-overflow-hidden"><span class="dk-block dk-h-8 dk-bg-accent" data-w="${(r.latestByHabit[i] * 100).toFixed(1)}"></span></span></li>`).join('')}</ul>`;
}

function steps() {
  return `<p class="dk-m-t12 dk-fw-600">What each step changed</p>
    <ol class="dk-m-t4 dk-pl-20">${Object.keys(POLICIES).map((p) => {
      const r = run(p);
      return `<li class="dk-p-2-0">${POLICIES[p]}: ${pct(r.latestShare)} on the latest, the oldest ${r.oldestBehind} releases behind, ${r.window} versions to support, ${r.forcedPer1000.toFixed(1)} forced updates per 1,000 a month.</li>`;
    }).join('')}</ol>`;
}

export function render(r, fixed) {
  const tail = fixed
    ? `${n(r.forced)} forced updates from day 90 to day ${DAYS - 1}: each one a restart the person did not choose.`
    : `On day ${DAYS - 1}, ${n(r.onFirstRelease)} installs were still on the first release: none of them had restarted since the second release came out on day ${RELEASE_DAYS}.`;
  return `${figures(r)}${chart(r, !fixed)}${habits(r)}${fixed ? steps() : ''}<p class="dk-m-t10 dk-fs-12 dk-muted">${tail}</p>`;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const policy = fixed ? 'block' : 'restart';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${n(INSTALLS)} installs of a desktop app, a release every ${RELEASE_DAYS} days, for ${DAYS} days. Each update downloads on release day. ${fixed
      ? `It still installs on the next restart. From ${PROMPT_AFTER} days after a release the app asks to restart, once a day, and people say yes on ${PROMPT_ACCEPT * 100}% of days. The server refuses versions more than ${MAX_BEHIND} releases behind, and those installs update at once.`
      : 'It installs the next time the app starts, which is what Electron does if you never call quitAndInstall.'}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn(`Run ${DAYS} days`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-status role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-out></div>`;
  const out = vp.querySelector('[data-out]');
  const say = vp.querySelector('[data-status]');
  vp.querySelector('[data-run]').addEventListener('click', () => {
    say.textContent = `Running ${DAYS} days for ${n(INSTALLS)} installs…`;
    out.innerHTML = '';
    setTimeout(() => {
      const r = run(policy);
      const h = headline(r);
      say.innerHTML = status(h.text, h.tone);
      out.innerHTML = render(r, fixed);
      out.querySelectorAll('[data-h]').forEach((e) => { e.style.height = `${e.dataset.h}%`; });
      out.querySelectorAll('[data-w]').forEach((e) => { e.style.width = `${e.dataset.w}%`; });
    }, 30);
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
