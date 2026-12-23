import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SHOPPERS = 600;
export const NORMAL = 6000;
export const STUCK = 4000;
export const SCRAPER = 20000;
export const QUOTA = 8000;
export const PER_IP = 300;
export const PER_SHOPPER = 500;
const MINUTES = 60;
const SEED = 1152;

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

// Same draws as the book's hour(), so the counts match chapter 115.
export function hour(rng = mulberry32(SEED)) {
  const hits = [];
  for (let i = 0; i < NORMAL; i++) hits.push({ who: 'shopper', ip: rng.int(0, 7), user: rng.int(1, SHOPPERS) });
  for (let i = 0; i < STUCK; i++) hits.push({ who: 'stuck', ip: rng.int(0, 7), user: 0 });
  for (let i = 0; i < SCRAPER; i++) hits.push({ who: 'scraper', ip: 100 + rng.int(0, 1999), user: -1 });
  for (let i = hits.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [hits[i], hits[j]] = [hits[j], hits[i]];
  }
  return hits;
}

export const KEYS = {
  ip: 'per IP address, 300 an hour each',
  ua: "per User-Agent string, 8,000 an hour for the agent's name",
  agent: 'per verified agent, 8,000 an hour; a claim with no valid signature gets a 403',
  shopper: 'per verified agent, 8,000 an hour, and per shopper, 500 an hour; a claim with no valid signature gets a 403',
};

export function limit(hits, key) {
  const used = new Map();
  const take = (k, max) => {
    const n = used.get(k) || 0;
    if (n >= max) return false;
    used.set(k, n + 1);
    return true;
  };
  const served = { shopper: 0, stuck: 0, scraper: 0 };
  const minutes = Array.from({ length: MINUTES }, () => ({ asked: 0, refused: 0 }));
  hits.forEach((h, i) => {
    let ok;
    if (key === 'ip') ok = take(`ip:${h.ip}`, PER_IP);
    else if (key === 'ua') ok = take('ua', QUOTA);
    else if (h.who === 'scraper') ok = false;
    else ok = (key === 'agent' || take(`user:${h.user}`, PER_SHOPPER)) && take('agent', QUOTA);
    if (ok) served[h.who]++;
    if (h.who === 'shopper') {
      const m = minutes[Math.floor((i * MINUTES) / hits.length)];
      m.asked++;
      if (!ok) m.refused++;
    }
  });
  const firstRefused = minutes.findIndex((m) => m.refused > 0);
  const lastServed = minutes.reduce((last, m, i) => (m.refused < m.asked ? i : last), -1);
  return { served, refused: NORMAL - served.shopper, minutes, firstRefused, noneFrom: lastServed < MINUTES - 1 ? lastServed + 1 : -1 };
}

export const n = (x) => x.toLocaleString('en-US');
export const clock = (m) => `14:${String(m).padStart(2, '0')}`;

const CELL = {
  all: ['■', 'dk-ok', 'every request served'],
  some: ['◆', 'dk-warn', 'some refused'],
  none: ['▲', 'dk-bad', 'all refused'],
};
const cell = (m) => (m.refused === 0 ? 'all' : m.refused < m.asked ? 'some' : 'none');

// The shapes differ, so the loader's colour marks would only clutter the strip.
function strip(minutes) {
  const kinds = minutes.map(cell);
  const groups = [];
  for (let i = 0; i < kinds.length; i += 10) groups.push(kinds.slice(i, i + 10).map((k) => `<span class="${CELL[k][1]}">${CELL[k][0]}</span>`).join(''));
  const used = Object.keys(CELL).filter((k) => kinds.includes(k));
  return `
    <p class="dk-m-t10 dk-fs-12 dk-muted">The shoppers' requests, one mark per minute from 14:00 to 14:59:</p>
    <p class="dk-m-t4 dk-mono dk-fs-13 dk-lh-15 dk-break" aria-hidden="true" data-no-mark>${groups.join(' ')}</p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-12 dk-flex dk-wrap dk-gap-10" aria-hidden="true" data-no-mark>${used.map((k) => `<li><span class="${CELL[k][1]}">${CELL[k][0]}</span> ${CELL[k][2]}</li>`).join('')}</ul>`;
}

function when(r) {
  if (r.firstRefused < 0) return '';
  if (r.firstRefused === r.noneFrom) return ` From ${clock(r.noneFrom)} no shopper's request got through.`;
  const first = ` The first refusal came at ${clock(r.firstRefused)}`;
  return r.noneFrom < 0 ? `${first}.` : `${first}, and from ${clock(r.noneFrom)} no shopper's request got through.`;
}

const scraped = (x) => (x === SCRAPER ? `All ${n(x)} of the scraper's requests were served.` : x ? `The scraper got ${n(x)} of its ${n(SCRAPER)} served.` : "None of the scraper's requests were served.");

function report(key, hits) {
  const r = limit(hits, key);
  const signed = key === 'agent' || key === 'shopper';
  return {
    out: `${r.refused ? status(`${n(r.refused)} of ${n(NORMAL)} requests for shoppers were refused with a 429.`, 'bad') : status(`All ${n(NORMAL)} requests for shoppers were served.`, 'ok')} ${scraped(r.served.scraper)}${when(r)}`,
    detail: `
      ${strip(r.minutes)}
      <ul class="dk-list-none dk-m-t10 dk-p-0">
        <li class="dk-p-4-0 dk-border-t">Shoppers, through the agent: ${n(r.served.shopper)} served, ${n(r.refused)} refused</li>
        <li class="dk-p-4-0 dk-border-t">One shopper's stuck task: ${n(r.served.stuck)} of ${n(STUCK)} served</li>
        <li class="dk-p-4-0 dk-border-t dk-border-b">The scraper, sending the agent's User-Agent: ${signed ? `all ${n(SCRAPER)} refused with a 403, since none had a valid signature` : r.served.scraper === SCRAPER ? `all ${n(SCRAPER)} served` : `${n(r.served.scraper)} of ${n(SCRAPER)} served`}</li>
      </ul>
      <p class="dk-m-t8 dk-muted">Counted ${KEYS[key]}.</p>`,
  };
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">One hour at the shop's API. The shopping agent sends ${n(NORMAL)} requests for ${SHOPPERS} shoppers from 8 addresses, one shopper's stuck task adds ${n(STUCK)}, and a scraper sends ${n(SCRAPER)} from 2,000 addresses with the agent's User-Agent copied. ${fixed
      ? `The quota of ${n(QUOTA)} an hour counts requests that carry a valid signature from the agent's key.`
      : `Every request that sends the agent's User-Agent shares one quota of ${n(QUOTA)} an hour.`}</p>
    <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-option${fixed ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">${fixed
      ? `Also give each shopper ${PER_SHOPPER} an hour inside the quota`
      : `Count per IP address instead, ${PER_IP} an hour each`}</span></label>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Replay the hour', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  const out = vp.querySelector('[data-out]');
  const detail = vp.querySelector('[data-detail]');
  const option = vp.querySelector('[data-option]');
  const play = () => {
    const key = fixed ? (option.checked ? 'shopper' : 'agent') : option.checked ? 'ip' : 'ua';
    const r = report(key, hour());
    out.innerHTML = r.out;
    detail.innerHTML = r.detail;
  };
  vp.querySelector('[data-run]').addEventListener('click', play);
  option.addEventListener('change', play);
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
