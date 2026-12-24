import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const SESSION_MS = 300000;
export const CAP_MS = 5000;
export const DEFAULT_AT = 259500;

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

// The book's typing model: short gaps, and a pause of 0.8-4 s before about 6% of keys.
export function typing(rng, ms) {
  const keys = [];
  for (let t = 0; t < ms; ) {
    keys.push(Math.round(t));
    t += rng.next() < 0.06 ? 800 + rng.next() * 3200 : 60 - Math.log(1 - rng.next()) * 120;
  }
  return keys;
}

export const replayKeys = () => typing(mulberry32(1), SESSION_MS);

export const PASSAGE = 'Dear hiring team, I would like to apply for the support lead role. For four years I have answered people who were stuck, tired or upset, and I have learned that the first reply matters most. A clear answer that comes quickly calms people down, and a vague one makes every later message harder. In my current job I wrote a shared set of answers for the questions we see each week, and I kept it up to date as the product changed. I also started a weekly call where we read a few hard tickets together and agree on what a good reply looks like. New people learn faster that way, and the rest of us argue less about tone. I like writing things down so that the next person does not have to work them out again. When something breaks, I write to customers before they write to us, and I tell them what we know and when we will know more. I would bring that habit to your team, along with a lot of patience for long threads. I would be glad to talk about it. Kind regards, Fenna';

function fakeClock() {
  let now = 0;
  let id = 1;
  const timers = [];
  const run = (until) => {
    for (;;) {
      timers.sort((a, b) => a.when - b.when || a.id - b.id);
      const next = timers[0];
      if (!next || next.when > until) break;
      timers.shift();
      now = next.when;
      next.fn();
    }
  };
  return {
    now: () => now,
    setTimeout(fn, ms) {
      timers.push({ id, when: now + Math.max(0, ms), fn });
      return id++;
    },
    clearTimeout(x) {
      const i = timers.findIndex((t) => t.id === x);
      if (i >= 0) timers.splice(i, 1);
    },
    advanceTo(t) {
      run(t);
      now = Math.max(now, t);
    },
    runAll: () => run(Infinity),
  };
}

function debounce(fn, wait, c) {
  let timer;
  return () => {
    c.clearTimeout(timer);
    timer = c.setTimeout(fn, wait);
  };
}

function throttle(fn, wait, c) {
  let last;
  let timer;
  let pending = false;
  const invoke = () => {
    last = c.now();
    pending = false;
    fn();
  };
  return () => {
    pending = true;
    if (last === undefined || c.now() - last >= wait) {
      c.clearTimeout(timer);
      timer = undefined;
      invoke();
    } else if (timer === undefined) {
      timer = c.setTimeout(() => {
        timer = undefined;
        if (pending) invoke();
      }, wait - (c.now() - last));
    }
  };
}

// Lodash's debounce with maxWait, step for step, on the fake clock.
function debounceMax(fn, wait, maxWait, c) {
  let lastCall;
  let lastInvoke = 0;
  let timer;
  let pending = false;
  const should = (t) => lastCall === undefined || t - lastCall >= wait || t - lastInvoke >= maxWait;
  const invoke = (t) => {
    lastInvoke = t;
    pending = false;
    fn();
  };
  const expired = () => {
    const t = c.now();
    if (should(t)) {
      timer = undefined;
      if (pending) invoke(t);
      return;
    }
    timer = c.setTimeout(expired, Math.min(wait - (t - lastCall), maxWait - (t - lastInvoke)));
  };
  return () => {
    const t = c.now();
    const due = should(t);
    pending = true;
    lastCall = t;
    if (due && timer === undefined) {
      lastInvoke = t;
      timer = c.setTimeout(expired, wait);
    } else if (due) {
      timer = c.setTimeout(expired, wait);
      invoke(t);
    } else if (timer === undefined) {
      timer = c.setTimeout(expired, wait);
    }
  };
}

export const HANDLERS = {
  d3: { label: 'Debounce 3 s', kind: 'debounce', wait: 3000 },
  d1: { label: 'Debounce 1 s', kind: 'debounce', wait: 1000 },
  m5: { label: 'Debounce 3 s with maxWait 5 s', kind: 'max', wait: 3000, maxWait: CAP_MS },
  t5: { label: 'Throttle 5 s, leading and trailing', kind: 'throttle', wait: CAP_MS },
  every: { label: 'Every keystroke', kind: 'every' },
};
export const MODES = { broken: ['d3', 'd1'], fixed: ['m5', 't5'] };

// Save times for these key times, counting only saves that ran by `until`.
export function saveTimes(keys, h, until = Infinity) {
  const c = fakeClock();
  const saves = [];
  const save = () => saves.push(c.now());
  const run = h.kind === 'every' ? save
    : h.kind === 'debounce' ? debounce(save, h.wait, c)
      : h.kind === 'throttle' ? throttle(save, h.wait, c)
        : debounceMax(save, h.wait, h.maxWait, c);
  for (const t of keys) {
    if (t > until) break;
    c.advanceTo(t);
    run();
  }
  if (until === Infinity) c.runAll();
  else c.advanceTo(until);
  return saves;
}

export const atOrBefore = (xs, t) => {
  let lo = 0;
  let hi = xs.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

export function crashAt(keys, saves, t) {
  const i = atOrBefore(saves, t);
  const lastSave = i === 0 ? null : saves[i - 1];
  const typed = atOrBefore(keys, t);
  const saved = lastSave === null ? 0 : atOrBefore(keys, lastSave);
  return { typed, saved, lost: typed - saved, saves: i, lastSave };
}

// A crash fires no event; closing the tab fires visibilitychange, which only the fixed autosave hears.
export function ending(keys, h, how, at, savesOnHidden) {
  const saves = saveTimes(keys, h, at);
  const r = crashAt(keys, saves, at);
  if (how !== 'close' || !savesOnHidden || r.lost === 0) return { ...r, saveList: saves, flushed: false };
  return { ...r, saved: r.typed, lost: 0, saves: r.saves + 1, lastSave: at, saveList: [...saves, at], flushed: true };
}

// The book's measure: crash every 100 ms of the session and count the keys lost.
export function summary(keys, h) {
  const saves = saveTimes(keys, h);
  let total = 0;
  let worst = 0;
  let worstAt = 0;
  let crashes = 0;
  for (let t = 0; t <= keys.at(-1); t += 100) {
    const { lost } = crashAt(keys, saves, t);
    total += lost;
    if (lost > worst) {
      worst = lost;
      worstAt = t;
    }
    crashes++;
  }
  return { saves: saves.length, meanLost: Math.round((total / crashes) * 10) / 10, worstLost: worst, worstAt };
}

export const clock = (ms) => {
  const d = Math.round(ms / 100);
  return `${Math.floor(d / 600)}:${String(Math.floor((d % 600) / 10)).padStart(2, '0')}.${d % 10}`;
};
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const n = (x) => x.toLocaleString('en-US');
const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const keystrokes = (x) => `${n(x)} keystroke${x === 1 ? '' : 's'}`;

let REPLAY;
const replay = () => (REPLAY ??= { keys: replayKeys(), sums: {} });
const sumFor = (src, key) => (src.sums[key] ??= summary(src.keys, HANDLERS[key]));

function strip(saveList, at, w) {
  const marks = [];
  for (let s = 0; s < Math.max(at, 1); s += w) {
    const hit = saveList.some((t) => t >= s && t < s + w);
    marks.push(`<span class="${hit ? 'dk-ok' : 'dk-muted'}">${hit ? '■' : '·'}</span>${marks.length % 6 === 5 ? ' ' : ''}`);
  }
  return `<p class="dk-m-t8 dk-fs-12 dk-muted">Saves before the end, one mark per ${w / 1000} s: ■ at least one save, · none.</p>
    <p class="dk-m-t4 dk-mono dk-fs-13 dk-break" aria-hidden="true" data-no-mark>${marks.join('')}</p>`;
}

function draft(text, r) {
  const saved = text(r.saved);
  const typed = text(r.typed);
  let p = 0;
  while (p < saved.length && p < typed.length && saved[p] === typed[p]) p++;
  const tail = saved.length > 70 ? `…${saved.slice(-70)}` : saved;
  const lost = typed.slice(p);
  return `<p class="dk-m-t8 dk-break">The server has: ${saved ? `“${esc(tail)}”` : 'nothing yet'}</p>
    ${lost ? `<p class="dk-m-t4 dk-break">Lost: <del class="dk-bad" data-no-mark>${esc(lost.length > 400 ? `${lost.slice(0, 400)}…` : lost)}</del></p>` : ''}`;
}

function setup(vp, mode, state) {
  const fixed = mode === 'fixed';
  const how = () => HANDLERS[state.how[mode]];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? `Fenna's job application autosaves with a cap: no keystroke waits more than ${CAP_MS / 1000} s for a save, pause or not. It also saves when the tab is hidden.`
      : "Fenna's job application autosaves with a trailing debounce: each keystroke restarts the timer, and the save runs only after a pause that long. Nothing listens for the tab being hidden."}</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-items-center dk-gap-8">
      <label class="dk-fs-13" for="as-how">Autosave</label>
      <select id="as-how" class="dk-font-inherit dk-max-w-full dk-min-w-0 dk-p-4-8 dk-r-6 dk-border dk-bg dk-ink" data-how>${MODES[mode].map((k) => `<option value="${k}"${k === state.how[mode] ? ' selected' : ''}>${HANDLERS[k].label}</option>`).join('')}</select>
    </div>
    <fieldset class="dk-border-0 dk-p-0 dk-m-t8 dk-accent">
      <legend class="dk-p-0 dk-fs-13 dk-fw-700">Typing</legend>
      <label class="dk-flex dk-items-center dk-gap-6 dk-fs-13 dk-pointer"><input type="radio" name="as-src" value="replay"${state.src === 'replay' ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">Replay Fenna's five minutes, ${n(replay().keys.length)} keystrokes</span></label>
      <label class="dk-flex dk-items-center dk-gap-6 dk-fs-13 dk-pointer"><input type="radio" name="as-src" value="own"${state.src === 'own' ? ' checked' : ''}> <span class="dk-flex-1 dk-min-w-0">Type your own</span></label>
    </fieldset>
    <div data-replay>
      <label class="dk-block dk-mt-8 dk-fs-13" for="as-at">Crash moment: <output for="as-at" data-at-out>${clock(state.at)}</output></label>
      <input id="as-at" type="range" class="dk-w-full dk-border-box dk-accent dk-mt-4" min="0" max="${Math.floor(replay().keys.at(-1) / 100) * 100}" step="100" value="${state.at}" aria-valuetext="${clock(state.at)}" data-at>
    </div>
    <div data-own>
      <label class="dk-block dk-mt-8 dk-fs-13" for="as-pad">Type for 20 seconds or more without stopping, then crash the tab. Escape in the box crashes it at once.</label>
      <textarea id="as-pad" rows="4" class="dk-w-full dk-border-box dk-mt-4 dk-p-8 dk-r-6 dk-border dk-bg dk-ink dk-font-inherit dk-fs-13" data-pad></textarea>
    </div>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Crash the tab', 'data-run', true)}${btn('Close the tab', 'data-close')}${btn('Jump to the worst moment', 'data-worst')}${btn('Start again', 'data-reset')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;

  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');
  const detail = $('[data-detail]');
  const at = $('[data-at]');
  const pad = $('[data-pad]');
  pad.value = state.own.text;
  pad.readOnly = Boolean(state.own.end);

  const show = () => {
    const own = state.src === 'own';
    $('[data-replay]').hidden = own;
    $('[data-own]').hidden = !own;
    $('[data-worst]').hidden = own;
    $('[data-reset]').hidden = !own;
    const end = own ? state.own.end : state.replayEnd && { how: state.replayEnd, at: state.at };
    if (!end) {
      out.textContent = '';
      detail.innerHTML = '';
      return;
    }
    const src = own ? { keys: state.own.keys, sums: {} } : replay();
    const h = how();
    const r = ending(src.keys, h, end.how, end.at, fixed);
    const verb = end.how === 'close' ? 'Closing the tab' : 'The crash';
    const tone = r.lost === 0 ? 'ok' : fixed ? 'warn' : 'bad';
    out.innerHTML = `${status(r.lost ? `${verb} at ${clock(end.at)} lost ${keystrokes(r.lost)} of ${n(r.typed)}.` : `${verb} at ${clock(end.at)} lost nothing.`, tone)} ${r.flushed
      ? 'visibilitychange fired as the tab was hidden, and the autosave sent everything.'
      : r.lastSave === null ? 'No save had run yet.' : `The last save ran ${secs(end.at - r.lastSave)} earlier, at ${clock(r.lastSave)}.`}`;
    const why = r.flushed || r.lost === 0 ? ''
      : end.how === 'close' && !fixed ? 'Nothing listens for visibilitychange, so closing the tab loses the same as a crash. '
        : h.kind === 'debounce' ? `A debounce of ${h.wait / 1000} s saves only after a pause that long, and there was none between the last save and the end. `
          : `A crash fires no event, so the cap bounds the loss: at most the last ${CAP_MS / 1000} s of typing.${end.at - r.lastSave > CAP_MS ? ` The last save is more than ${CAP_MS / 1000} s old only because a pause followed it.` : ''} `;
    const s = sumFor(src, state.how[mode]);
    detail.innerHTML = `
      ${draft(own ? (i) => (i ? state.own.values[i - 1] : '') : (i) => PASSAGE.slice(0, i), r)}
      ${strip(r.saveList, end.at, own ? Math.max(1000, Math.ceil(end.at / 30000) * 1000) : 10000)}
      <p class="dk-m-t8">${why}${r.saves} save${r.saves === 1 ? '' : 's'} had run by then. Over ${own ? `your ${keystrokes(src.keys.length)}` : 'the whole replay'}, this autosave makes ${n(s.saves)} save${s.saves === 1 ? '' : 's'}; a crash at any tenth of a second loses ${s.meanLost} keystrokes on average and ${s.worstLost} at worst.</p>`;
  };

  $('[data-how]').addEventListener('change', (e) => {
    state.how[mode] = e.target.value;
    show();
  });
  for (const radio of vp.querySelectorAll('[name="as-src"]')) {
    radio.addEventListener('change', () => {
      state.src = radio.value;
      show();
    });
  }
  at.addEventListener('input', () => {
    state.at = Number(at.value);
    $('[data-at-out]').textContent = clock(state.at);
    at.setAttribute('aria-valuetext', clock(state.at));
    if (state.replayEnd) show();
  });
  pad.addEventListener('input', () => {
    if (state.own.end) return;
    const now = performance.now();
    if (!state.own.keys.length) state.own.t0 = now;
    state.own.keys.push(Math.round(now - state.own.t0));
    state.own.values.push(pad.value);
    state.own.text = pad.value;
  });
  const end = (kind) => {
    if (state.src === 'replay') state.replayEnd = kind;
    else if (!state.own.keys.length) {
      out.textContent = 'Type something first, then crash the tab.';
      return;
    } else {
      state.own.end = { how: kind, at: state.own.end ? state.own.end.at : Math.round(performance.now() - state.own.t0) };
      pad.readOnly = true;
    }
    show();
  };
  pad.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') end('crash');
  });
  $('[data-run]').addEventListener('click', () => end('crash'));
  $('[data-close]').addEventListener('click', () => end('close'));
  $('[data-worst]').addEventListener('click', () => {
    state.at = sumFor(replay(), state.how[mode]).worstAt;
    at.value = String(state.at);
    $('[data-at-out]').textContent = clock(state.at);
    at.setAttribute('aria-valuetext', clock(state.at));
    state.replayEnd = 'crash';
    show();
  });
  $('[data-reset]').addEventListener('click', () => {
    state.own = { keys: [], values: [], text: '', t0: 0, end: null };
    pad.value = '';
    pad.readOnly = false;
    show();
    pad.focus();
  });
  show();
}

export function initDemo(root) {
  const state = { how: { broken: 'd3', fixed: 'm5' }, src: 'replay', at: DEFAULT_AT, replayEnd: null, own: { keys: [], values: [], text: '', t0: 0, end: null } };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', state),
    renderFixed: (vp) => setup(vp, 'fixed', state),
  });
}
