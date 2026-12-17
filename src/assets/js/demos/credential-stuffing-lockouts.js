import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
export const PAIRS = 20000;
export const PEOPLE = 8000;
const ADDRESSES = 2500;
const LIMIT = 5;

function rng(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function day(fixed) {
  const r = rng(27);
  const out = { matched: 0, taken: 0, refused: 0, stepUps: 0, peopleLocked: 0, peopleReset: 0, peopleStepUp: 0 };
  const perAccount = new Map();
  const perAddress = new Map();
  const perHour = new Map();
  const add = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (let i = 0; i < PAIRS; i++) {
    const works = r() < 0.012;
    const listed = r() < 0.8;
    const hasEmail = r() < 0.04;
    const from = i % ADDRESSES;
    add(perAccount, i);
    add(perAddress, from);
    add(perHour, `${from} ${Math.floor((i / PAIRS) * 24)}`);
    if (!works) continue;
    out.matched += 1;
    if (!fixed) { out.taken += 1; continue; }
    if (listed) { out.refused += 1; continue; }
    out.stepUps += 1;
    if (hasEmail) out.taken += 1;
  }
  const over = (map) => [...map.values()].filter((n) => n >= LIMIT).length;
  out.locksOnAttacker = over(perAccount);
  out.blockedAddresses = over(perHour);
  out.perAddress = Math.max(...perAddress.values());
  for (let i = 0; i < PEOPLE; i++) {
    let typos = 0;
    while (r() < 0.3 && typos < LIMIT) typos += 1;
    const listed = r() < 0.07;
    const newDevice = r() < 0.05;
    if (!fixed) { if (typos >= LIMIT) out.peopleLocked += 1; continue; }
    if (listed) out.peopleReset += 1;
    else if (newDevice) out.peopleStepUp += 1;
  }
  return out;
}

export async function rangeQuery(password) {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password)))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return { sent: hash.slice(0, 5), kept: hash.slice(5) };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Someone bought ${PAIRS.toLocaleString('en-US')} email and password pairs stolen from other sites. Their script tries each pair here once, from ${ADDRESSES.toLocaleString('en-US')} home internet addresses. ${PEOPLE.toLocaleString('en-US')} real people sign in on the same day. ${fixed ? 'The app refuses passwords that are in public breach lists, and emails a code when a correct password comes from a new device.' : `The app locks an account after ${LIMIT} wrong passwords, and blocks an address after ${LIMIT} in an hour.`}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the day</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    const d = day(fixed);
    const q = await rangeQuery('password123');
    const row = (label, value, color = 'inherit') => `<div style="display:flex;justify-content:space-between;gap:12px;padding:4px 0;border-top:1px solid var(--casebook-border);"><dt>${label}</dt><dd style="margin:0;font-weight:700;color:${color};">${value.toLocaleString('en-US')}</dd></div>`;
    vp.querySelector('[data-out]').innerHTML = `
      <dl style="margin:0;">
        ${row('Stolen pairs that work here', d.matched)}
        ${fixed ? row('Refused, password is in a breach list', d.refused, OK) + row('Asked for an emailed code', d.stepUps) : row('Accounts locked against the script', d.locksOnAttacker, BAD) + row('Addresses blocked', d.blockedAddresses, BAD)}
        ${row('Accounts taken over', d.taken, fixed ? OK : BAD)}
        ${fixed ? row('Real people asked for a new password', d.peopleReset) + row('Real people asked for an emailed code', d.peopleStepUp) : row('Real people locked out', d.peopleLocked, BAD)}
      </dl>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">${d.taken} ${d.taken === 1 ? 'account was' : 'accounts were'} taken over,</strong> because the thief could read the owner's email as well. The breach-list check never sends the password. For "password123" it sends the first five characters of a hash, <code>${q.sent}</code>, and compares the rest here.`
        : `<strong style="color:${BAD};">${d.taken} accounts were taken over, and neither limit fired once.</strong> Each account saw one attempt, and no address made more than ${d.perAddress} in the whole day. The ${d.peopleLocked} people who were locked out had mistyped their own password.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
