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

// The book's typing: about 8 keys a second, a pause after each sentence and now and then a longer one.
export function writing(rng, chars) {
  const exp = (mean) => -Math.log(1 - rng.next()) * mean;
  const keys = [];
  let at = 0;
  let words = 0;
  let sentence = 8 + Math.floor(rng.next() * 8);
  while (keys.length < chars) {
    const len = 3 + Math.floor(rng.next() * 6);
    for (let i = 0; i < len; i++) keys.push({ at: (at += 60 + exp(70)), ch: 'w' });
    if (++words === sentence) {
      keys.push({ at: (at += 60 + exp(70)), ch: '.' });
      at += 1000 + exp(1000);
      words = 0;
      sentence = 8 + Math.floor(rng.next() * 8);
    } else if (rng.next() < 0.03) at += 3000 + exp(2000);
    keys.push({ at: (at += 60 + exp(70)), ch: ' ' });
  }
  return keys;
}

export const replayKeys = () => writing(mulberry32(15), 3000);

export const RULES = {
  s2: { label: 'Merge keys within 2 s', windowMs: 2000, word: false, cursor: false },
  key: { label: 'Every keystroke', windowMs: 0, word: false, cursor: false },
  ms500: { label: 'Merge keys within 500 ms', windowMs: 500, word: false, cursor: false },
  word: { label: 'Break after a space, a 1 s pause or a cursor jump', windowMs: 1000, word: true, cursor: true },
  wordOnly: { label: 'Break after a space or a 1 s pause, ignore the cursor', windowMs: 1000, word: true, cursor: false },
};
export const MODES = { broken: ['s2', 'key', 'ms500'], fixed: ['word', 'wordOnly'] };

const posOf = (keys, i) => keys[i].pos ?? i;

export function joins(keys, i, rule) {
  const prev = keys[i - 1];
  const k = keys[i];
  if (!prev || k.at - prev.at > rule.windowMs) return false;
  if (rule.word && prev.ch === ' ') return false;
  return !(rule.cursor && posOf(keys, i) !== posOf(keys, i - 1) + 1);
}

export function stepStarts(keys, rule) {
  const starts = [];
  keys.forEach((_, i) => {
    if (!joins(keys, i, rule)) starts.push(i);
  });
  return starts;
}

export function undoSteps(keys, rule) {
  const starts = stepStarts(keys, rule);
  const sizes = starts.map((s, j) => (starts[j + 1] ?? keys.length) - s);
  return { steps: sizes.length, meanChars: Math.round((keys.length / sizes.length) * 10) / 10, worstChars: Math.max(...sizes) };
}

// The story's moment: the end of the 2 s rule's biggest step, right after a full stop.
export function stopPoint(keys) {
  const starts = stepStarts(keys, RULES.s2);
  const ends = starts.map((s, j) => starts[j + 1] ?? keys.length);
  const sizes = starts.map((s, j) => ends[j] - s);
  return ends[sizes.indexOf(Math.max(...sizes))];
}

export const INSERT = 'not ';
export const WORDS_BACK = 2;
export const JUMP_MS = 800;
export const GAP_MS = 130;

export function lastSentenceStart(keys) {
  let i = keys.length - 2;
  while (i >= 0 && keys[i].ch !== '.') i--;
  return i + 2;
}

// Tobias moves the cursor back two words into the sentence he just ended and types INSERT there.
export function withAddedWord(keys) {
  let p = keys.length;
  for (let w = 0; w < WORDS_BACK; w++) {
    while (p > 0 && keys[p - 1].ch !== 'w') p--;
    while (p > 0 && keys[p - 1].ch === 'w') p--;
  }
  let at = keys.at(-1).at + JUMP_MS;
  const added = [...INSERT].map((ch, i) => ({ at: i ? (at += GAP_MS) : at, ch, pos: p + i }));
  return [...keys, ...added];
}

export function undoOnce(keys, rule, cut) {
  const starts = stepStarts(keys.slice(0, cut), rule);
  return starts.length ? starts.at(-1) : 0;
}

export function cutsAfter(keys, rule, presses) {
  const cuts = [keys.length];
  for (let j = 0; j < presses && cuts.at(-1) > 0; j++) cuts.push(undoOnce(keys, rule, cuts.at(-1)));
  return cuts;
}

export function pressesForSentence(keys, rule, sentenceStart) {
  const cuts = [keys.length];
  while (cuts.at(-1) > sentenceStart) cuts.push(undoOnce(keys, rule, cuts.at(-1)));
  return { presses: cuts.length - 1, chars: keys.length - cuts.at(-1) };
}

const BANK = {
  3: ['the', 'old', 'sea', 'map', 'sun', 'fog', 'day', 'far', 'low', 'red', 'bay', 'oak'],
  4: ['path', 'hill', 'road', 'mist', 'town', 'pier', 'lane', 'moss', 'rock', 'wall', 'gate', 'fern'],
  5: ['river', 'stone', 'light', 'north', 'cliff', 'bench', 'ridge', 'creek', 'grass', 'beach', 'tower', 'field'],
  6: ['harbor', 'valley', 'garden', 'bridge', 'meadow', 'forest', 'hollow', 'market', 'island', 'summit', 'canyon', 'castle'],
  7: ['lantern', 'orchard', 'village', 'shelter', 'evening', 'station', 'morning', 'country', 'pasture', 'cottage', 'quarter', 'channel'],
  8: ['woodland', 'mountain', 'hillside', 'seashore', 'farmland', 'rainfall', 'lakeside', 'footpath', 'sunlight', 'crossing', 'moorland', 'junction'],
};
export const BANK_LENGTHS = Object.fromEntries(Object.entries(BANK).map(([n, ws]) => [n, ws.every((w) => w.length === Number(n))]));

// The book's keys are letters, spaces and full stops; spell each word from a list so the text can be read.
export function letters(keys) {
  const out = keys.map((k) => k.ch);
  let w = 0;
  let capital = true;
  for (let i = 0; i < keys.length; ) {
    if (keys[i].ch !== 'w') {
      if (keys[i].ch === '.') capital = true;
      i++;
      continue;
    }
    let j = i;
    while (j < keys.length && keys[j].ch === 'w') j++;
    const word = BANK[j - i][(w++ * 7) % 12];
    for (let x = i; x < j; x++) out[x] = x === i && capital ? word[0].toUpperCase() : word[x - i];
    capital = false;
    i = j;
  }
  return out;
}

export function docOrder(keys) {
  const order = [];
  keys.forEach((k, i) => order.splice(k.pos ?? order.length, 0, i));
  return order;
}

const n = (x) => x.toLocaleString('en-US');
const plural = (x, one, many = `${one}s`) => `${n(x)} ${x === 1 ? one : many}`;
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

let CACHE;
function model() {
  if (CACHE) return CACHE;
  const all = replayKeys();
  const stop = stopPoint(all);
  const base = all.slice(0, stop);
  const jumped = withAddedWord(base);
  CACHE = { all, stop, base, jumped, chars: { base: letters(base), jumped: letters(jumped) }, sums: {} };
  return CACHE;
}

function describe(text, places, sentences) {
  if (/^\s+$/.test(text)) return 'a space.';
  if (text === '.') return 'a full stop.';
  if (text.length <= 12) return `“${esc(text.trim())}”${text.trim().endsWith('.') ? '' : '.'}`;
  return `${plural(text.split(/[ .]+/).filter(Boolean).length, 'word')} from ${plural(sentences, 'sentence')}${places > 1 ? `, in ${places} places` : ''}.`;
}

function render(vp, mode, state) {
  const m = model();
  const keys = state.jump ? m.jumped : m.base;
  const chars = state.jump ? m.chars.jumped : m.chars.base;
  const rule = RULES[state.rule[mode]];
  const cuts = cutsAfter(keys, rule, state.presses);
  const cut = cuts.at(-1);
  const prevCut = cuts.at(-2) ?? cut;
  const order = docOrder(keys);
  const sentenceOf = [];
  let s = 0;
  order.forEach((i) => {
    sentenceOf[i] = s;
    if (keys[i].ch === '.') s++;
  });
  const cls = (i) => (i < cut ? 'kept' : i < prevCut ? 'latest' : 'earlier');
  const firstGone = order.findIndex((i) => i >= cut);
  let from = Math.max(0, Math.min(firstGone < 0 ? order.length : firstGone, order.length - 180) - 90);
  while (from > 0 && chars[order[from - 1]] !== ' ') from--;
  const runs = [];
  for (let d = from; d < order.length; d++) {
    const c = cls(order[d]);
    const added = order[d] >= m.stop;
    if (runs.length && runs.at(-1).c === c && runs.at(-1).added === added) runs.at(-1).t += chars[order[d]];
    else runs.push({ c, t: chars[order[d]], added });
  }
  const html = runs.map((r) => {
    if (r.c === 'kept') return r.added ? `<ins class="dk-c-accent-ink">${esc(r.t)}</ins>` : esc(r.t);
    if (r.c === 'latest') return `<del class="dk-bad">${esc(r.t)}</del>`;
    const t = r.t.length > 120 ? `${r.t.slice(0, 60)}… ${n(r.t.length - 60)} more` : r.t;
    return `<del class="dk-faint">${esc(t)}</del>`;
  }).join('');

  const sum = (m.sums[state.rule[mode]] ??= undoSteps(m.all, rule));
  const fixed = mode === 'fixed';
  const select = `<div class="dk-mt-8 dk-flex dk-wrap dk-items-center dk-gap-8"><label class="dk-fs-13" for="ur-rule-${mode}">Undo steps</label><select id="ur-rule-${mode}" class="dk-font-inherit dk-max-w-full dk-min-w-0 dk-p-4-8 dk-r-6 dk-border dk-bg dk-ink" data-rule>${MODES[mode].map((k) => `<option value="${k}"${k === state.rule[mode] ? ' selected' : ''}>${RULES[k].label}</option>`).join('')}</select></div>`;

  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">${fixed
      ? `Carys's editor ends an undo step after a space or after a pause of more than 1 s${rule.cursor ? ', and when the next key lands anywhere other than right after the last one' : '. This version ignores where the cursor is'}.`
      : 'The first editor groups keystrokes into undo steps by time alone: a key joins the current step if it comes soon enough after the last one.'} In the replay of the book's typing model, Tobias has typed ${n(m.stop)} keystrokes, ${clock(keys[m.stop - 1].at)} in, and just ended a sentence.</p>
    ${select}
    <p class="dk-m-t6 dk-fs-12 dk-muted">Over all ${n(m.all.length)} keystrokes of the replay, this rule makes ${plural(sum.steps, 'undo step')}: ${sum.meanChars} characters per undo on average, ${n(sum.worstChars)} at most.</p>
    <div class="dk-mt-8 dk-flex dk-wrap dk-gap-8">${btn('Undo once', 'data-undo', true)}${btn('Undo the last sentence', 'data-sentence')}${btn(state.jump ? 'Word added' : 'Go back and add a word', `data-jump${state.jump ? ' disabled' : ''}`)}${btn('Start again', 'data-reset')}</div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" data-out role="status"></p>
    <p class="dk-m-t8 dk-p-8 dk-r-6 dk-border dk-bg-surface-2 dk-fs-13 dk-lh-16 dk-break">${from > 0 ? '…' : ''}${html}</p>
    <p class="dk-m-t6 dk-fs-12 dk-muted">The model types words of 3 to 8 letters; the demo spells them from a word list, so the text is nonsense. Struck through: taken back by the last press, then by earlier ones. Ctrl+Z or Cmd+Z inside the demo presses Undo once.</p>`;

  const out = vp.querySelector('[data-out]');
  if (state.msg) out.innerHTML = state.msg;
  else if (cut < prevCut) {
    const gone = order.filter((i) => i >= cut && i < prevCut);
    const text = gone.map((i) => chars[i]).join('');
    let places = 0;
    order.forEach((i, d) => {
      if (i >= cut && i < prevCut && !(d > 0 && order[d - 1] >= cut && order[d - 1] < prevCut)) places++;
    });
    const sentences = new Set(gone.map((i) => sentenceOf[i])).size;
    const size = prevCut - cut;
    out.innerHTML = `${status(`Press ${n(state.presses)} took back ${plural(size, 'character')}: ${describe(text, places, sentences)}`, size > 9 ? 'bad' : rule.windowMs === 0 ? 'warn' : 'ok')} ${n(keys.length - cut)} of ${n(keys.length)} characters are gone so far.`;
  } else out.textContent = state.presses ? 'Nothing left to undo.' : state.jump ? `0.8 s after the full stop, Tobias moved the cursor back two words and typed “${INSERT.trim()}”. Press Undo once to take it back.` : 'Tobias wants to take back the last word he typed. Press Undo once.';
  state.msg = '';

  const again = () => render(vp, mode, state);
  vp.querySelector('[data-rule]')?.addEventListener('change', (e) => {
    state.rule[mode] = e.target.value;
    state.presses = 0;
    again();
  });
  const undo = () => {
    if (cut === 0) return;
    state.presses++;
    again();
    vp.querySelector('[data-undo]').focus();
  };
  vp.querySelector('[data-undo]').addEventListener('click', undo);
  vp.onkeydown = (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    }
  };
  vp.querySelector('[data-sentence]').addEventListener('click', () => {
    const start = lastSentenceStart(m.base);
    const r = pressesForSentence(keys, rule, start);
    const len = keys.length - start;
    state.presses = r.presses;
    const tone = r.chars > len + 1 ? 'bad' : r.presses > 30 ? 'bad' : 'ok';
    state.msg = `${status(`${plural(r.presses, 'press', 'presses')} to take back his last sentence, ${plural(len, 'character')} long.`, tone)} ${r.chars > len + 1 ? `Together they took back ${plural(r.chars, 'character')}, ${n(r.chars - len)} more than the sentence.` : 'Nothing before it went.'}`;
    again();
    vp.querySelector('[data-sentence]').focus();
  });
  vp.querySelector('[data-jump]').addEventListener('click', () => {
    state.jump = true;
    state.presses = 0;
    again();
    vp.querySelector('[data-undo]').focus();
  });
  vp.querySelector('[data-reset]').addEventListener('click', () => {
    state.jump = false;
    state.presses = 0;
    again();
    vp.querySelector('[data-reset]').focus();
  });
}

export function initDemo(root) {
  const state = { rule: { broken: 's2', fixed: 'word' }, presses: 0, jump: false, msg: '' };
  wireToggleDemo(root, {
    renderBroken: (vp) => {
      state.presses = 0;
      render(vp, 'broken', state);
    },
    renderFixed: (vp) => {
      state.presses = 0;
      render(vp, 'fixed', state);
    },
  });
}
