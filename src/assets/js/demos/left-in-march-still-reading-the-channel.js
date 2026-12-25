import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const YEAR = 365;
export const SEED = 1251;
export const BIG = 5000;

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

// The book's draws, in the book's order, so seed 1251 gives the book's channels.
export function channels(seed = SEED, n = 1000) {
  const next = mulberry32(seed);
  return Array.from({ length: n }, () => {
    const size = Math.round(3 * (BIG / 3) ** next());
    const removals = Array.from({ length: Math.round(size / 4) }, () => YEAR * next());
    const stolen = next() < 0.1;
    const day = YEAR * next();
    return { size, removals, theft: stolen ? day : null, lag: next() };
  });
}

export const SCHEMES = [
  { id: 'never', how: 'One shared key, never changed' },
  { id: 'pairwise', how: 'A new key on each removal, encrypted to every remaining member' },
  { id: 'tree', how: 'A ratchet tree as in MLS, changed on each removal' },
  { id: 'updates', how: 'The same tree, with every member updating its own keys' },
];

export const perRemoval = (size, id) => (id === 'never' ? 0 : id === 'pairwise' ? size - 1 : Math.ceil(Math.log2(size)));

export function runYear(chs, id, everyDays = 7) {
  let encryptions = 0;
  let leaverReads = 0;
  let stolenReads = 0;
  let removed = 0;
  let thefts = 0;
  for (const c of chs) {
    const perDay = 0.1 * c.size;
    removed += c.removals.length;
    encryptions += c.removals.length * perRemoval(c.size, id);
    if (id === 'updates') encryptions += c.size * Math.round(YEAR / everyDays) * Math.ceil(Math.log2(c.size));
    if (id === 'never') for (const d of c.removals) leaverReads += perDay * (YEAR - d);
    if (c.theft === null) continue;
    thefts++;
    // Stolen keys read until the owner's next own update, or the year's end.
    stolenReads += perDay * (id === 'updates' ? Math.min(everyDays * c.lag, YEAR - c.theft) : YEAR - c.theft);
  }
  return {
    id,
    removeOneOfBig: perRemoval(BIG, id),
    encryptions: Math.round(encryptions / chs.length),
    leaverReads: Math.round(leaverReads / removed),
    stolenReads: Math.round(stolenReads / Math.max(1, thefts)),
    removed,
    thefts,
    channels: chs.length,
  };
}

const n = (x) => x.toLocaleString('en-US');
const days = (d) => (d === 1 ? 'every day' : `every ${d} days`);

function row(r, everyDays) {
  const s = SCHEMES.find((x) => x.id === r.id);
  return `<li class="dk-p-6-0 dk-border-t dk-break"><span class="dk-fw-600">${s.how}${r.id === 'updates' ? ` ${days(everyDays)}` : ''}</span>
    <span class="dk-block dk-fs-12 dk-muted">Removing one of ${n(BIG)} members: ${n(r.removeOneOfBig)} encryptions. Per channel a year: ${n(r.encryptions)}.</span>
    <span class="dk-block">${status(`Each person who left read ${n(r.leaverReads)} later messages on average.`, r.leaverReads ? 'bad' : 'ok')}</span>
    <span class="dk-block">${status(`Stolen keys read ${n(r.stolenReads)} messages on average.`, r.id === 'updates' ? 'ok' : 'bad')}</span></li>`;
}

function verdict(rows, fixed, everyDays) {
  const last = rows[rows.length - 1];
  if (!fixed) {
    return `${status(`Each person who left could still read ${n(last.leaverReads)} later messages on average.`, 'bad')} Stolen keys read ${n(last.stolenReads)} on average in the ${last.thefts} channels where a device's keys were stolen. Removing someone cost ${n(last.removeOneOfBig)} encryptions, because no key changed.`;
  }
  return `${status(`People who left read ${n(last.leaverReads)} later messages, and stolen keys read ${n(last.stolenReads)} on average.`, 'ok')} Removing one of ${n(BIG)} members took ${n(last.removeOneOfBig)} encryptions instead of ${n(rows[0].removeOneOfBig)}. Updating ${days(everyDays)} cost ${n(last.encryptions)} encryptions per channel a year, spread over every member's device.`;
}

function setup(vp, fixed) {
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The book's model: 1,000 encrypted channels of 3 to ${n(BIG)} members, for a year. A quarter of the members leave, each member posts 0.1 messages a day, and in about 1 channel in 10 one device's keys are stolen and nobody notices. ${fixed
      ? 'Each removal changes the channel key. Three ways to do it run side by side.'
      : 'Every channel keeps the key it started with, and a removal only takes the name off the server\'s list.'}</p>
    ${fixed ? `<label class="dk-block dk-mt-8 dk-fs-13">Each member updates its own keys
      <select class="dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink" data-every>${[1, 7, 30].map((d) => `<option value="${d}"${d === 7 ? ' selected' : ''}>${days(d)}</option>`).join('')}</select>
    </label>` : ''}
    <div class="dk-mt-8">${btn('Run the year', 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <ul class="dk-list-none dk-m-t4 dk-p-0 dk-fs-13 dk-lh-15" data-rows></ul>`;
  const out = vp.querySelector('[data-out]');
  const list = vp.querySelector('[data-rows]');
  const every = vp.querySelector('[data-every]');
  let ran = false;
  const draw = () => {
    const everyDays = every ? Number(every.value) : 7;
    const chs = channels();
    const rows = (fixed ? ['pairwise', 'tree', 'updates'] : ['never']).map((id) => runYear(chs, id, everyDays));
    list.innerHTML = rows.map((r) => row(r, everyDays)).join('');
    out.innerHTML = verdict(rows, fixed, everyDays);
    ran = true;
  };
  vp.querySelector('[data-run]').addEventListener('click', draw);
  if (every) every.addEventListener('change', () => { if (ran) draw(); });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
