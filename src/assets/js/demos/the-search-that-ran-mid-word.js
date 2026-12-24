import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const DEBOUNCE_MS = 50;
export const LATENCY_MS = 80;
export const KEY_GAP_MS = 120;
export const BEFORE_SPACE_MS = 400;
export const ON_CANDIDATE_MS = 700;
export const BETWEEN_WORDS_MS = 500;
export const BEFORE_PICK_MS = 600;
export const TARGET = '新宿三丁目';

// Sorted by reading, so results come back in kana order.
export const STATIONS = [
  { name: '池袋', kana: 'いけぶくろ', romaji: 'ikebukuro' },
  { name: '上野', kana: 'うえの', romaji: 'ueno' },
  { name: '品川', kana: 'しながわ', romaji: 'shinagawa' },
  { name: '渋谷', kana: 'しぶや', romaji: 'shibuya' },
  { name: '新大久保', kana: 'しんおおくぼ', romaji: 'shin-okubo' },
  { name: '新宿', kana: 'しんじゅく', romaji: 'shinjuku' },
  { name: '新宿御苑前', kana: 'しんじゅくぎょえんまえ', romaji: 'shinjuku-gyoemmae' },
  { name: '新宿三丁目', kana: 'しんじゅくさんちょうめ', romaji: 'shinjuku-sanchome' },
  { name: '新橋', kana: 'しんばし', romaji: 'shimbashi' },
  { name: '東京', kana: 'とうきょう', romaji: 'tokyo' },
];

export function match(q) {
  if (!q) return [];
  const lower = q.toLowerCase();
  return STATIONS.filter((s) => s.name.startsWith(q) || s.kana.startsWith(q) || s.romaji.startsWith(lower)).map((s) => s.name);
}

// What a romaji input method shows after each key, then what Space converts it to.
export const WORDS = [
  { keys: 'shinjuku', steps: ['s', 'sh', 'し', 'しn', 'しんj', 'しんじゅ', 'しんじゅk', 'しんじゅく'], converted: '新宿' },
  { keys: 'sanchoume', steps: ['s', 'さ', 'さn', 'さんc', 'さんch', 'さんちょ', 'さんちょう', 'さんちょうm', 'さんちょうめ'], converted: '三丁目' },
];

// Event order from UI Events; 'safari' moves the confirming Enter after compositionend.
export function keystrokes(browser = 'chrome') {
  const events = [];
  let t = 0;
  let before = '';
  WORDS.forEach((w, wi) => {
    if (wi) t += BETWEEN_WORDS_MS;
    w.steps.forEach((step, i) => {
      if (i) t += KEY_GAP_MS;
      events.push({ t, type: 'keydown', key: w.keys[i], keyCode: 229, isComposing: i > 0 });
      if (!i) events.push({ t, type: 'compositionstart' });
      events.push({ t, type: 'input', isComposing: true, value: before + step });
    });
    t += BEFORE_SPACE_MS;
    events.push({ t, type: 'keydown', key: ' ', keyCode: 229, isComposing: true });
    events.push({ t, type: 'input', isComposing: true, value: before + w.converted });
    t += ON_CANDIDATE_MS;
    const enter = { type: 'keydown', key: 'Enter', keyCode: 229, confirms: w.converted };
    const end = { t, type: 'compositionend', data: w.converted, value: before + w.converted };
    if (browser === 'safari') events.push(end, { ...enter, t: t + 1, isComposing: false });
    else events.push({ ...enter, t, isComposing: true }, end);
    before += w.converted;
  });
  t += BEFORE_PICK_MS;
  events.push({ t, type: 'keydown', key: 'Enter', keyCode: 13, isComposing: false });
  return events;
}

export function fakeClock() {
  let now = 0;
  let seq = 0;
  const timers = new Map();
  return {
    now: () => now,
    set(fn, ms) {
      timers.set(++seq, { at: now + ms, fn });
      return seq;
    },
    clear(id) {
      timers.delete(id);
    },
    advance(to) {
      for (;;) {
        let next = null;
        for (const [id, x] of timers) if (x.at <= to && (!next || x.at < next.at)) next = { id, ...x };
        if (!next) break;
        timers.delete(next.id);
        now = next.at;
        next.fn();
      }
      now = to;
    },
  };
}

// The book's createTypeahead: debounce, abort the in-flight search, cache, latest generation paints.
export function createTypeahead({ debounceMs, latencyMs, clock, onSend, onResults }) {
  const cache = new Map();
  let timer = 0;
  let inflight = 0;
  let generation = 0;
  const run = (q) => {
    clock.clear(inflight);
    const gen = ++generation;
    if (cache.has(q)) return onResults(q, cache.get(q));
    onSend(q);
    inflight = clock.set(() => {
      if (gen !== generation) return;
      const results = match(q);
      cache.set(q, results);
      onResults(q, results);
    }, latencyMs);
  };
  return {
    input(q) {
      clock.clear(timer);
      timer = clock.set(() => run(q), debounceMs);
    },
  };
}

export function typeStation({ fixed = false, debounceMs = DEBOUNCE_MS, browser = 'chrome', skip229 = true } = {}) {
  const clock = fakeClock();
  const log = [];
  let list = [];
  let composing = false;
  let changedWhileComposing = 0;
  let blanks = 0;
  let accepted = null;
  const ta = createTypeahead({
    debounceMs,
    latencyMs: LATENCY_MS,
    clock,
    onSend: (q) => log.push({ t: clock.now(), kind: 'sent', q, composing, converted: WORDS.some((w, i) => q === WORDS.slice(0, i + 1).map((x) => x.converted).join('')) }),
    onResults: (q, results) => {
      if (results.join() !== list.join() && composing) {
        changedWhileComposing++;
        if (!results.length) blanks++;
      }
      list = results;
      const sent = [...log].reverse().find((x) => x.kind === 'sent' && x.q === q);
      if (sent) Object.assign(sent, { n: results.length, top: results[0] || null });
    },
  });
  for (const e of keystrokes(browser)) {
    clock.advance(e.t);
    if (e.type === 'compositionstart') composing = true;
    if (e.type === 'compositionend') {
      composing = false;
      log.push({ t: e.t, kind: 'end', data: e.data });
    }
    if (e.type === 'input' && !(fixed && e.isComposing)) ta.input(e.value);
    if (e.type === 'compositionend' && fixed) ta.input(e.value);
    if (e.type !== 'keydown' || e.key !== 'Enter') continue;
    const skipped = fixed && (e.isComposing || (skip229 && e.keyCode === 229));
    if (skipped) log.push({ t: e.t, kind: 'skipped', confirms: e.confirms, isComposing: e.isComposing });
    else if (list[0]) {
      accepted = list[0];
      log.push({ t: e.t, kind: 'accepted', station: accepted, confirms: e.confirms || null, isComposing: e.isComposing });
      break;
    } else log.push({ t: e.t, kind: 'nothing', confirms: e.confirms || null, isComposing: e.isComposing });
  }
  if (!accepted) clock.advance(clock.now() + LATENCY_MS + debounceMs);
  const sent = log.filter((x) => x.kind === 'sent');
  return {
    log,
    accepted,
    right: accepted === TARGET,
    requests: sent.length,
    whileComposing: sent.filter((x) => x.composing).length,
    unconverted: sent.filter((x) => x.composing && !x.converted).length,
    changedWhileComposing,
    blanks,
  };
}

const ja = (s) => `<span lang="ja">${s}</span>`;
const n = (x) => x.toLocaleString('en-US');

export function headline(r) {
  const last = r.log[r.log.length - 1];
  const parts = [r.right ? `Accepted ${ja(r.accepted)}.` : `Accepted ${ja(r.accepted)}, and Juno wanted ${ja(TARGET)}.`];
  if (last.kind === 'accepted' && last.confirms) {
    parts.push(`That Enter was meant to confirm ${ja(last.confirms)}${last.isComposing ? ' in the input method' : ', and it arrived after compositionend with isComposing false'}.`);
  }
  const reqs = `${r.requests} ${r.requests === 1 ? 'request' : 'requests'}`;
  parts.push(r.whileComposing
    ? `${reqs} went out before the word was confirmed${r.unconverted ? `, ${r.unconverted} of them for romaji or kana she had not converted yet` : ''}.`
    : `${reqs}, ${['', 'sent', 'both sent'][r.requests] || 'all sent'} after compositionend.`);
  const times = r.changedWhileComposing === 1 ? 'once' : `${r.changedWhileComposing} times`;
  parts.push(r.changedWhileComposing
    ? `The list changed ${times} while she was composing${r.blanks ? `, ${r.blanks} of them to empty` : ''}.`
    : 'The list never changed while she was composing.');
  return status(parts.join(' '), r.right ? 'ok' : 'bad');
}

function row(x) {
  const when = `<span class="dk-mono dk-tabular dk-muted">${n(x.t)} ms</span>`;
  if (x.kind === 'sent') {
    const tag = x.composing ? ' <span class="dk-bad dk-fw-700">while composing</span>' : '';
    const found = x.n === undefined ? 'aborted' : x.n ? `${x.n} ${x.n === 1 ? 'station' : 'stations'}, ${ja(x.top)} highlighted` : 'no stations';
    return `${when} searched "${ja(x.q)}": ${found}${tag}`;
  }
  if (x.kind === 'end') return `${when} compositionend: ${ja(x.data)} confirmed`;
  const which = x.confirms ? `Enter that confirmed ${ja(x.confirms)} (isComposing ${x.isComposing}, keyCode 229)` : 'Enter on the list (keyCode 13)';
  if (x.kind === 'skipped') return `${when} ${which}: <span class="dk-ok">skipped</span>`;
  if (x.kind === 'nothing') return `${when} ${which}: nothing highlighted, so nothing happened`;
  return `${when} ${which}: <span class="${x.station === TARGET ? 'dk-ok' : 'dk-bad'} dk-fw-700">accepted ${ja(x.station)}</span>`;
}

const SELECT = 'dk-block dk-font-inherit dk-w-full dk-max-w-full dk-border-box dk-mt-4 dk-p-4-6 dk-border dk-r-6 dk-bg dk-ink';

function setup(vp, fixed) {
  const id = fixed ? 'srw-fixed' : 'srw-broken';
  const controls = fixed
    ? `<label class="dk-block dk-mt-8 dk-fs-13 dk-fw-700" for="${id}-browser">Browser event order</label>
      <select id="${id}-browser" data-browser class="${SELECT}"><option value="chrome">UI Events spec and Chrome: Enter, then compositionend</option><option value="safari">Safari: compositionend, then Enter</option></select>
      <label class="dk-flex dk-items-center dk-gap-6 dk-mt-8 dk-fs-13 dk-pointer"><input type="checkbox" class="dk-accent dk-flex-none" data-skip229 checked> <span class="dk-flex-1 dk-min-w-0">Also skip an Enter whose keyCode is 229</span></label>`
    : `<label class="dk-block dk-mt-8 dk-fs-13 dk-fw-700" for="${id}-debounce">Debounce</label>
      <select id="${id}-debounce" data-debounce class="${SELECT}"><option value="50">50 ms, as in the book's demo</option><option value="300">300 ms</option></select>`;
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? 'The fixed box skips input and keydown events while isComposing is true, and starts the debounce on compositionend.'
      : "The box as shipped: every input event goes into the book's debounced typeahead, and Enter accepts the highlighted station."} Juno types ${ja('新宿')} (shinjuku), presses Space and Enter, then ${ja('三丁目')} (sanchoume), Space and Enter, and Enter once more to pick ${ja(TARGET)}.</p>
    ${controls}
    <div class="dk-mt-8">${btn(`Type ${ja(TARGET)}`, 'data-run', true)}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <div class="dk-fs-13 dk-lh-15" data-detail></div>`;
  let ran = false;
  const play = () => {
    ran = true;
    const r = fixed
      ? typeStation({ fixed, browser: vp.querySelector('[data-browser]').value, skip229: vp.querySelector('[data-skip229]').checked })
      : typeStation({ debounceMs: Number(vp.querySelector('[data-debounce]').value) });
    vp.querySelector('[data-out]').innerHTML = headline(r);
    vp.querySelector('[data-detail]').innerHTML = `<ul class="dk-list-none dk-m-t8 dk-p-0">${r.log.map((x) => `<li class="dk-p-4-0 dk-border-t dk-break">${row(x)}</li>`).join('')}</ul>
      <p class="dk-m-t8 dk-fs-12 dk-muted">The book's model: a 50 ms debounce and 80 ms per request, with abort, cache and latest-wins. The typing is the demo's own: 120 ms between keys, 400 ms before Space, 700 ms on the candidate before Enter.</p>`;
  };
  vp.querySelector('[data-run]').addEventListener('click', play);
  vp.querySelectorAll('input, select').forEach((el) => el.addEventListener('change', () => ran && play()));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, false),
    renderFixed: (vp) => setup(vp, true),
  });
}
