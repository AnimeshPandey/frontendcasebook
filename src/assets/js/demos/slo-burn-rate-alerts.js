import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const DAY = 1440;
const MINUTES = 28 * DAY;
const PER_MIN = 100;
const BUDGET = 0.01;
const BASE = 0.004;
const START = 10 * DAY + 14 * 60;
export const RULES = [
  { kind: 'page', long: 60, short: 5, burn: 14.4 },
  { kind: 'page', long: 360, short: 30, burn: 6 },
  { kind: 'ticket', long: 3 * DAY, short: 360, burn: 1 },
];
export const SCENARIOS = [
  { name: 'Healthy month', rate: () => BASE },
  { name: 'Release makes 20% of views slow', rate: (m) => (m >= START && m < START + 180 ? 0.2 : BASE) },
  { name: 'Slow drift to 2% over a week', rate: (m) => (m < START ? BASE : BASE + Math.min(1, (m - START) / (7 * DAY)) * (0.02 - BASE)) },
];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function traffic(rate, seed = 56) {
  const r = rng(seed);
  const bad = new Float64Array(MINUTES + 1);
  for (let m = 0; m < MINUTES; m++) {
    const mean = PER_MIN * rate(m);
    let k = 0;
    for (let p = Math.exp(-mean), u = r(), cdf = p; u > cdf && k < PER_MIN; ) { k++; p *= mean / k; cdf += p; }
    bad[m + 1] = bad[m] + k;
  }
  return bad;
}

const share = (bad, m, w) => (m < w ? 0 : (bad[m] - bad[m - w]) / (PER_MIN * w));

export function naive(bad) {
  const fires = [];
  let on = false;
  for (let m = 5; m <= MINUTES; m++) {
    const now = share(bad, m, 5) > BUDGET;
    if (now && !on) fires.push({ m, kind: 'page' });
    on = now;
  }
  return fires;
}

export function burnRate(bad) {
  const fires = [];
  const on = RULES.map(() => false);
  for (let m = 5; m <= MINUTES; m++) {
    RULES.forEach((rule, i) => {
      const now = share(bad, m, rule.long) / BUDGET > rule.burn && share(bad, m, rule.short) / BUDGET > rule.burn;
      if (now && !on[i]) fires.push({ m, kind: rule.kind });
      on[i] = now;
    });
  }
  return fires;
}

const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
const when = (m) => (m < 120 ? `${m} min` : `${(m / 60).toFixed(1)} h`);
const spent = (bad, m) => `${((bad[m] - bad[START] - BASE * PER_MIN * (m - START)) / (BUDGET * PER_MIN * MINUTES) * 100).toFixed(1)}%`;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">SLO: 99% of page views over 28 days have an INP of 200 ms or less, so 1% may be slow. The site gets ${PER_MIN} views a minute, 0.4% of them slow on a good day. ${fixed ? 'Alerts fire when the error budget burns fast over a long window and a short one together: 14.4× over 1 hour and 5 minutes pages, 6× over 6 hours and 30 minutes pages, 1× over 3 days and 6 hours files a ticket.' : 'An alert pages whenever more than 1% of the last 5 minutes of views were slow.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Replay three 28-day months</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const rows = SCENARIOS.map((s) => {
      const bad = traffic(s.rate);
      const fires = (fixed ? burnRate : naive)(bad);
      const pages = fires.filter((f) => f.kind === 'page');
      const after = fires.find((f) => f.m > START);
      return { s, bad, pages, tickets: fires.length - pages.length, after };
    });
    const healthy = rows[0].pages.length;
    const cell = (row, i) => {
      const total = `${count(row.pages.length, 'page')}, ${count(row.tickets, 'ticket')}`;
      if (i === 0) return total;
      if (!row.after) return `${total}; nothing after the change`;
      return `${total}; first after the change: a ${row.after.kind} at ${when(row.after.m - START)}, with ${spent(row.bad, row.after.m)} of the month's budget spent by then`;
    };
    const table = rows.map((row, i) => `<tr><th scope="row" style="text-align:left;font-weight:400;padding:3px 10px 3px 0;vertical-align:top;">${row.s.name}</th><td style="padding:3px 0;font-variant-numeric:tabular-nums;">${cell(row, i)}</td></tr>`).join('');
    vp.querySelector('[data-out]').innerHTML = `${fixed
      ? `<strong style="color:${OK};">0 pages in the healthy month.</strong> The release pages within the hour, and the slow drift, which never crosses a paging threshold, files a ticket.`
      : `<strong style="color:${BAD};">${healthy} pages in a month where nothing was wrong.</strong> Five minutes is 500 views, so a handful of slow ones by chance crosses 1%. On-call learns to ignore it.`}
      <table style="margin-top:8px;font-size:13px;border-collapse:collapse;"><caption style="text-align:left;padding-bottom:4px;">Alerts in each month; the change lands on day 10 at 14:00</caption><tbody>${table}</tbody></table>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
