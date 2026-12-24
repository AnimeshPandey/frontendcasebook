import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// The book's seeded generator (mulberry32), so the counts match chapter 130.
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

export function attacks(rng, n) {
  return Array.from({ length: n }, () => {
    const r = rng();
    return { kind: r < 0.5 ? 'framed' : r < 0.75 ? 'sandboxed' : 'swap', lands: rng() < 0.6 };
  });
}

export function people(rng, n) {
  return Array.from({ length: n }, () => {
    const r = rng();
    return r < 0.25 ? 'touch' : r < 0.28 ? 'assistive' : r < 0.325 ? 'keyboard' : 'mouse';
  });
}

export const MIN_GAP_MS = 500;
// t: ms after the consent page appears.
export const TIMELINE = {
  swap: [{ t: 0, type: 'focus' }, { t: 40, type: 'click' }, { t: 150, type: 'click' }],
  mouse: [{ t: 0, type: 'focus' }, { t: 300, type: 'pointermove' }, { t: 900, type: 'click' }],
  keyboard: [{ t: 0, type: 'focus' }, { t: 400, type: 'keydown', key: 'Tab' }, { t: 1000, type: 'click' }],
  assistive: [{ t: 0, type: 'focus' }, { t: 2000, type: 'click' }, { t: 3500, type: 'click' }],
};

// mode: 'none' accepts every click, 'disable' is the researcher's script, 'again' asks for a second press.
export function gate(events, mode) {
  const accepted = [];
  const prompted = [];
  let gesture = mode === 'none';
  let promptAt = null;
  for (const e of events) {
    if (e.type === 'focus') {
      if (mode === 'again') { gesture = false; promptAt = null; }
    } else if (e.type === 'pointermove' || e.type === 'keydown') {
      if (mode !== 'disable' || e.type === 'pointermove' || e.key === 'Tab') gesture = true;
    } else if (gesture) accepted.push(e.t);
    else if (mode === 'again') {
      if (promptAt === null) { prompted.push(e.t); promptAt = e.t; }
      else if (e.t - promptAt >= MIN_GAP_MS) { accepted.push(e.t); promptAt = null; }
    }
  }
  return { accepted, prompted };
}

const ATTEMPTS = attacks(mulberry32(130), 10000);
const PEOPLE = people(mulberry32(1302), 10000);

export function day(mode) {
  const landed = ATTEMPTS.filter((a) => a.lands);
  const swaps = landed.filter((a) => a.kind === 'swap').length;
  const swapGetsIn = gate(TIMELINE.swap, mode).accepted.length > 0;
  let lockedOut = 0;
  let extraStep = 0;
  let touch = 0;
  for (const p of PEOPLE) {
    // Like the researcher's script, the check runs only where (hover: hover) matches.
    if (p === 'touch') { touch++; continue; }
    const r = gate(TIMELINE[p], mode);
    if (!r.accepted.length) lockedOut++;
    else if (r.prompted.length) extraStep++;
  }
  return {
    attempts: ATTEMPTS.length, framedStopped: landed.length - swaps, swaps, hijacked: swapGetsIn ? swaps : 0,
    people: PEOPLE.length, assistive: PEOPLE.filter((p) => p === 'assistive').length, touch, lockedOut, extraStep,
  };
}

export const VISITORS = [
  { who: "Xenia's double-click page", input: 'swap', attack: true },
  { who: 'Wanda, with a mouse', input: 'mouse' },
  { who: 'Amara, with a screen reader', input: 'assistive' },
];

const n = (x) => x.toLocaleString('en-US');
const STEP = { click: 'click', pointermove: 'mouse move', keydown: 'key press' };
const steps = (events) => `page appears, then ${events.slice(1).map((e) => `${STEP[e.type]} at ${n(e.t)} ms`).join(', ')}`;

export function outcome(events, mode, attack = false) {
  const { accepted, prompted } = gate(events, mode);
  const clicks = events.filter((e) => e.type === 'click').length;
  const ignored = clicks - accepted.length - prompted.length;
  const asked = prompted.length ? `asked to press again at ${n(prompted[0])} ms` : '';
  if (accepted.length) {
    const text = `${asked ? `${asked}, then ` : ''}authorized at ${n(accepted[0])} ms`;
    return { text, tone: attack ? 'bad' : prompted.length ? 'warn' : 'ok', authorized: true };
  }
  const why = asked ? `${asked}${ignored ? `, ${ignored} later click ignored as too soon` : ''}` : `${clicks} clicks on a disabled button did nothing`;
  return { text: `${why}; not authorized`, tone: attack ? 'ok' : 'bad', authorized: false };
}

function setup(vp, mode) {
  const fixed = mode === 'again';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">The consent page asks "Allow Test Notes to read your files?" and sends frame-ancestors 'none' and X-Frame-Options: DENY. ${fixed
      ? `A click on Authorize with no mouse move or key press since the page appeared asks to press again, and a press ${MIN_GAP_MS} ms or more after that goes through.`
      : 'It accepts the first click on Authorize.'}</p>
    <div class="dk-mt-8">${btn('Run the consent page', 'data-run')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" data-out role="status"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const d = day(mode);
    const items = VISITORS.map((v) => {
      const o = outcome(TIMELINE[v.input], mode, v.attack);
      const alt = fixed && !v.attack ? outcome(TIMELINE[v.input], 'disable') : null;
      return `<li class="dk-p-6-0 dk-border-t dk-break">${v.who}: ${status(o.text, o.tone)}<br><span class="dk-fs-12 dk-muted">${steps(TIMELINE[v.input])}${alt ? `. With the button disabled until a mouse move or Tab: ${alt.text}` : ''}</span></li>`;
    }).join('');
    const off = day('disable');
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-list-none dk-m-0 dk-p-0">${items}</ul>
      <p class="dk-m-t8">Of ${n(d.attempts)} attempts, frame-ancestors stops the ${n(d.framedStopped)} framed ones that would have landed. ${status(`${n(d.hijacked)} of the ${n(d.swaps)} double-click swaps authorize.`, d.hijacked ? 'bad' : 'ok')}</p>
      <p class="dk-m-t6">Of ${n(d.people)} people a day, ${status(`${n(d.lockedOut)} are locked out`, d.lockedOut ? 'bad' : 'ok')} and ${n(d.extraStep)} press Authorize twice. ${fixed
        ? `Disabling the button until a mouse move or Tab would also stop ${n(d.swaps - off.hijacked)} swaps, and lock out ${n(off.lockedOut)} people who use a screen reader or voice control. The ${n(d.touch)} on touch screens skip both checks.`
        : `The swap's first click lands ${n(TIMELINE.swap[1].t)} ms after the page appears, and the framing headers never see it, because nothing is framed.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'none'),
    renderFixed: (vp) => setup(vp, 'again'),
  });
}
