import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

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

export const TICK_MS = 100;
export const BACKOFF_BASE_MS = 1_000;
export const SLOWDOWN = { durationMs: 120_000, perSecond: 50, capacity: 70, slowCapacity: 20, slowdown: [30_000, 40_000], timeoutMs: 1_000 };
const BREAKER = { failures: 20, windowMs: 2_000, openMs: 5_000 };
export const POLICIES = {
  none: { maxRetries: 0, backoff: false, budgetRatio: null, breaker: null },
  retries: { maxRetries: 3, backoff: false, budgetRatio: null, breaker: null },
  backoff: { maxRetries: 3, backoff: true, budgetRatio: null, breaker: null },
  budget: { maxRetries: 3, backoff: false, budgetRatio: 0.1, breaker: null },
  breaker: { maxRetries: 3, backoff: false, budgetRatio: 0.1, breaker: BREAKER },
};

// Book chapter 53's overload(), plus per-second counts for the table.
export function overload(rng, p, s) {
  const queue = [];
  const due = new Map();
  const issuedAt = [];
  const ok = [];
  const secs = s.durationMs / 1_000;
  const sent = Array(secs).fill(0);
  const refused = Array(secs).fill(0);
  let head = 0, dead = 0, tokens = 10, openUntil = -1, fails = [], wasted = 0, sentAfter = 0;
  for (let k = 0; k * TICK_MS < s.durationMs; k++) {
    const t = k * TICK_MS;
    const send = due.get(k) ?? [];
    for (let i = 0; i < (s.perSecond * TICK_MS) / 1_000; i++) {
      if (p.budgetRatio !== null) tokens = Math.min(10, tokens + p.budgetRatio);
      send.push({ req: ok.push(false) - 1, attempt: 0 });
      issuedAt.push(t);
    }
    for (const c of send) {
      if (k < openUntil) {
        if (c.attempt === 0) refused[Math.floor(t / 1_000)]++;
        continue;
      }
      if (c.attempt > 0 && p.budgetRatio !== null) {
        if (tokens < 1) continue;
        tokens--;
      }
      queue.push({ ...c, sentAt: k });
      sent[Math.floor(t / 1_000)]++;
      if (t >= s.slowdown[1]) sentAfter++;
    }
    const slow = t >= s.slowdown[0] && t < s.slowdown[1];
    // Dead calls still take capacity: the server can't tell the page gave up.
    for (let n = ((slow ? s.slowCapacity : s.capacity) * TICK_MS) / 1_000; n > 0 && head < queue.length; n--, head++) {
      if (head < dead) wasted++;
      else ok[queue[head].req] = true;
    }
    for (dead = Math.max(dead, head); dead < queue.length && queue[dead].sentAt <= k + 1 - s.timeoutMs / TICK_MS; dead++) {
      const c = queue[dead];
      if (p.breaker) {
        const b = p.breaker;
        fails = fails.filter((f) => f > t - b.windowMs);
        fails.push(t);
        if (fails.length >= b.failures) {
          openUntil = k + b.openMs / TICK_MS;
          fails = [];
        }
      }
      if (c.attempt >= p.maxRetries) continue;
      const at = k + 1 + (p.backoff ? Math.floor((rng.next() * BACKOFF_BASE_MS * 2 ** c.attempt) / TICK_MS) : 0);
      due.set(at, [...(due.get(at) ?? []), { req: c.req, attempt: c.attempt + 1 }]);
    }
  }
  const answered = Array(secs).fill(0);
  for (let r = 0; r < ok.length; r++) if (ok[r]) answered[Math.floor(issuedAt[r] / 1_000)]++;
  const back = s.slowdown[1] / 1_000;
  let lastBad = -1;
  answered.forEach((n, i) => {
    if (i >= back && n < 0.9 * s.perSecond) lastBad = i;
  });
  return {
    callsPerSecondAfter: sentAfter / (secs - back),
    success: ok.filter(Boolean).length / ok.length,
    wasted: wasted / head,
    downAfterS: lastBad < 0 ? 0 : lastBad === secs - 1 ? null : lastBad + 1 - back,
    answered,
    sent,
    refused,
  };
}

export const run = (key) => overload(mulberry32(53), POLICIES[key], SLOWDOWN);

export function windows(r, size = 10) {
  const sum = (a, i) => a.slice(i, i + size).reduce((x, y) => x + y, 0);
  return Array.from({ length: r.answered.length / size }, (_, w) => ({ from: w * size, answered: sum(r.answered, w * size), sent: sum(r.sent, w * size) }));
}

export function tally(r, s = SLOWDOWN) {
  const back = s.slowdown[1] / 1_000;
  const after = r.answered.slice(back);
  return {
    requests: r.answered.length * s.perSecond,
    gotPrice: r.answered.reduce((x, y) => x + y, 0),
    afterRequests: after.length * s.perSecond,
    afterGotPrice: after.reduce((x, y) => x + y, 0),
    refused: r.refused.reduce((x, y) => x + y, 0),
    secondsLeft: after.length,
  };
}

const n = (x) => x.toLocaleString('en-US');
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const same = (a, b) => a.callsPerSecondAfter.toFixed(1) === b.callsPerSecondAfter.toFixed(1) && tally(a).gotPrice === tally(b).gotPrice;

export function summary(key) {
  const s = SLOWDOWN;
  const r = run(key);
  const t = tally(r);
  const none = run('none');
  const head = r.downAfterS === null
    ? status(`Never recovered in the ${t.secondsLeft} s that were left. ${n(t.afterGotPrice)} of the ${n(t.afterRequests)} requests after the slowdown got a price.`, 'bad')
    : status(`Recovered ${r.downAfterS} s after the slowdown ended.`, 'ok');
  const body = `After 40 s the pages sent ${r.callsPerSecondAfter.toFixed(1)} calls a second to a service that answers ${s.capacity}. ${n(t.gotPrice)} of ${n(t.requests)} requests got a price (${pct(r.success)}), and ${pct(r.wasted)} of the service's time went to calls whose page had already given up.`;
  let compare = `With no retries at all, the service recovered ${none.downAfterS} s after the slowdown.`;
  if (key === 'backoff') {
    compare = same(r, run('retries'))
      ? 'Without backoff the numbers are the same: the waits moved each retry later, and every failed call was still retried.'
      : 'Without backoff the numbers differ.';
  } else if (key === 'budget') {
    compare = `${r.downAfterS > none.downAfterS ? 'Slower' : 'Faster'} than no retries at all, which recovered in ${none.downAfterS} s.`;
  } else if (key === 'breaker') {
    compare = `The cost: while it was open, the breaker failed ${n(t.refused)} requests at once without calling. The budget alone took ${run('budget').downAfterS} s to recover, and no retries ${none.downAfterS} s.`;
  }
  return { r, t, html: `${head} ${body} ${compare}` };
}

function table(r) {
  const s = SLOWDOWN;
  const good = 0.9 * s.perSecond * 10;
  const rows = windows(r).map((w) => {
    const slow = w.from * 1_000 >= s.slowdown[0] && w.from * 1_000 < s.slowdown[1];
    return `<tr class="dk-border-t"><td class="dk-p-4-8-4-0">${w.from}–${w.from + 10}${slow ? ' slow' : ''}</td><td class="dk-p-4-8-4-0">${status(`${n(w.answered)} of ${n(s.perSecond * 10)}`, w.answered >= good ? 'ok' : 'bad')}</td><td class="dk-p-4-0">${n(w.sent)}</td></tr>`;
  }).join('');
  return `<table class="dk-w-full dk-collapse dk-fs-12-5 dk-tabular">
    <caption class="dk-text-start dk-fs-12 dk-muted dk-p-b-4">Each 10 seconds: requests that got a price, and calls sent. The service answers ${n(s.capacity * 10)} calls in 10 s, ${n(s.slowCapacity * 10)} while slow.</caption>
    <thead><tr><th class="dk-text-start dk-p-4-8-4-0" scope="col">Seconds</th><th class="dk-text-start dk-p-4-8-4-0" scope="col">Got a price</th><th class="dk-text-start dk-p-4-0" scope="col">Calls sent</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}

const MODES = {
  broken: {
    how: 'Every page retries each failed call up to 3 times.',
    runs: [['retries', 'Run 3 retries'], ['backoff', 'Run 3 retries with backoff and jitter']],
  },
  fixed: {
    how: 'Retries come from a shared budget: each request adds a tenth of a token, up to 10, and a retry spends one. After 20 failures in 2 s the breaker stops calling for 5 s, and pages fail at once.',
    runs: [['breaker', 'Run budget and breaker'], ['budget', 'Run budget only']],
  },
};

function setup(vp, mode) {
  const s = SLOWDOWN;
  const m = MODES[mode];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Two minutes of product pages asking a price service for ${s.perSecond} prices a second. It answers ${s.capacity} calls a second, but only ${s.slowCapacity} from ${s.slowdown[0] / 1_000} s to ${s.slowdown[1] / 1_000} s. A page gives up on a call after ${s.timeoutMs / 1_000} s, and the service still works on it. ${m.how}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${m.runs.map(([key, label], i) => btn(label, `${i === 0 ? 'data-run ' : ''}data-policy="${key}"`, i === 0)).join('')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Press ${m.runs[0][1]} to play the two minutes.</div>
    <div class="dk-mt-8 dk-overflow-x-auto" data-table></div>
    <p class="dk-m-t6 dk-fs-12 dk-muted">Recovered means every second from then on, at least ${0.9 * s.perSecond} of the ${s.perSecond} requests got a price.</p>`;
  for (const b of vp.querySelectorAll('[data-policy]')) {
    b.addEventListener('click', () => {
      const out = summary(b.dataset.policy);
      vp.querySelector('[data-out]').innerHTML = out.html;
      vp.querySelector('[data-table]').innerHTML = table(out.r);
    });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
