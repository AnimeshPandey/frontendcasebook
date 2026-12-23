import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const TENANTS = 40;
export const BUSY = 0;
export const PROVIDER_TPS = 60000;
export const SHARE = (PROVIDER_TPS / TENANTS) * 2;
export const RPM = 60;
export const SIZES = [80000, 8000];
const SECONDS = 600;
const SEED = 111;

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

// Same draws as the book's traffic(), so the counts match chapter 111.
export function traffic(size = SIZES[0], rng = mulberry32(SEED)) {
  const calls = [];
  for (let t = 0; t < SECONDS; t++) {
    for (let tenant = 0; tenant < TENANTS; tenant++) {
      if (tenant === BUSY && t >= 180 && t < 360) for (let k = 0; k < 3; k++) calls.push({ t, tenant, tokens: size });
      else if (rng.next() < 0.2) calls.push({ t, tenant, tokens: rng.int(500, 8000) });
    }
  }
  return calls;
}

export class Bucket {
  constructor(rate, size) {
    this.rate = rate;
    this.size = size;
    this.level = size;
    this.at = 0;
  }
  take(t, n) {
    this.level = Math.min(this.size, this.level + (t - this.at) * this.rate);
    this.at = t;
    if (this.level < n) return false;
    this.level -= n;
    return true;
  }
  wait(n) {
    return Math.ceil((n - this.level) / this.rate);
  }
}

export const POLICIES = {
  none: 'no limit in the gateway',
  rpm: `${RPM} requests a minute per tenant`,
  tenant: `a token bucket per tenant, refilled at ${SHARE.toLocaleString('en-US')} tokens a second`,
};

export function replay(calls, policy) {
  const provider = new Bucket(PROVIDER_TPS, PROVIDER_TPS * 60);
  const own = Array.from({ length: TENANTS }, () => (policy === 'rpm' ? new Bucket(RPM / 60, RPM) : new Bucket(SHARE, SHARE * 60)));
  const r = { others: 0, othersRefused: 0, busy: 0, busyRefused: 0, byGateway: 0, provider429: 0, first: null };
  r.minutes = Array.from({ length: SECONDS / 60 }, () => ({ others: 0, refused: 0, busy: 0, busyServed: 0 }));
  for (const c of calls) {
    const m = r.minutes[Math.floor(c.t / 60)];
    const gate = policy === 'none' || own[c.tenant].take(c.t, policy === 'rpm' ? 1 : c.tokens);
    const ok = gate && provider.take(c.t, c.tokens);
    if (!gate) {
      r.byGateway++;
      r.first ??= { t: c.t, retryAfter: own[c.tenant].wait(policy === 'rpm' ? 1 : c.tokens) };
    } else if (!ok) r.provider429++;
    if (c.tenant === BUSY) {
      r.busy++;
      m.busy++;
      if (ok) m.busyServed++;
      else r.busyRefused++;
    } else {
      r.others++;
      m.others++;
      if (!ok) {
        r.othersRefused++;
        m.refused++;
      }
    }
  }
  return r;
}

export const n = (x) => x.toLocaleString('en-US');
export const clock = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const some = (x) => (x ? n(x) : 'none');

function table(minutes) {
  const cell = 'dk-p-4-6 dk-border-b';
  const rows = minutes.map((m, i) => `
    <tr>
      <th scope="row" class="${cell} dk-text-left dk-fw-400">${i}:00</th>
      <td class="${cell}">${m.refused ? `<span class="dk-bad">${n(m.refused)}</span>` : '0'} of ${n(m.others)}</td>
      <td class="${cell}">${n(m.busyServed)} of ${n(m.busy)}</td>
    </tr>`).join('');
  return `
    <div class="dk-overflow-x-auto dk-mt-10">
      <table class="dk-w-full dk-collapse dk-fs-12 dk-tabular">
        <caption class="dk-text-left dk-muted dk-p-4-0">Each minute of the replay</caption>
        <thead><tr>
          <th scope="col" class="${cell} dk-text-left">Minute</th>
          <th scope="col" class="${cell} dk-text-left">Other tenants: refused</th>
          <th scope="col" class="${cell} dk-text-left">Busy tenant: let through</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

export function report(size, fixed) {
  const calls = traffic(size);
  const r = replay(calls, fixed ? 'tenant' : 'rpm');
  const rpm = replay(calls, 'rpm');
  const none = replay(calls, 'none');
  const head = r.othersRefused
    ? status(`${n(r.othersRefused)} of the other tenants' ${n(r.others)} requests were refused.`, 'bad')
    : status(`None of the other tenants' ${n(r.others)} requests were refused.`, 'ok');
  const why = fixed
    ? `The busy tenant's own bucket refills at ${n(SHARE)} tokens a second. Once it is empty the gateway refuses that tenant alone${r.first ? `, first at ${clock(r.first.t)} with retry-after: ${r.first.retryAfter}` : ''}. The other buckets are untouched.`
    : `${RPM} requests a minute lets the busy tenant send one a second: ${n(size)} tokens a second, against ${n(PROVIDER_TPS)} a second for all ${TENANTS} tenants together.`;
  const compare = fixed
    ? `With ${POLICIES.rpm}, the same replay refuses ${some(rpm.othersRefused)} of the other tenants' requests. With no limit at all, the busy tenant has ${some(none.busyRefused)} refused, against ${n(r.busyRefused)} here.`
    : `With ${POLICIES.none}, the same replay refuses ${some(none.othersRefused)} of the other tenants' requests.`;
  return {
    out: `${head} The busy tenant had ${n(r.busyRefused)} of its ${n(r.busy)} refused.`,
    detail: `
      <p class="dk-m-t8">${why}</p>
      <p class="dk-m-t8">Refused by the gateway: ${n(r.byGateway)}. Refused by the provider with a 429: ${n(r.provider429)}.</p>
      <p class="dk-m-t8 dk-muted">${compare}</p>
      ${table(r.minutes)}`,
  };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">Ten minutes of traffic from ${TENANTS} tenants through one gateway, to a provider that allows ${n(PROVIDER_TPS)} tokens a second for all of them. From 3:00 to 6:00 one tenant's agent sends three requests a second. ${fixed
      ? `Each tenant has its own bucket of tokens, refilled at ${n(SHARE)} a second and holding a minute's worth.`
      : `Each tenant may send ${RPM} requests a minute, whatever their size.`}</p>
    <label class="dk-flex dk-wrap dk-items-center dk-gap-6 dk-mt-8 dk-fs-13">
      <span>Each of the busy tenant's requests</span>
      <select class="dk-font-inherit dk-p-4-8 dk-r-6 dk-border dk-bg dk-ink dk-max-w-full" data-size>${SIZES.map((s) => `<option value="${s}">${n(s)} tokens</option>`).join('')}</select>
    </label>
    <div class="dk-mt-8">${btn('Replay 10 minutes', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const size = vp.querySelector('[data-size]');
  let ran = false;
  const play = () => {
    ran = true;
    const r = report(Number(size.value), fixed);
    out.innerHTML = r.out;
    detail.innerHTML = r.detail;
  };
  vp.querySelector('[data-run]').addEventListener('click', play);
  size.addEventListener('change', () => ran && play());
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
