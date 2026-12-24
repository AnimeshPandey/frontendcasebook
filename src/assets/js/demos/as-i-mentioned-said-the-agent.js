import { wireToggleDemo } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

// Ported from book chapter 95 (v3.1.2): Mulberry32, turns, bargeIn and unheardMs.
export function mulberry32(seed = 42) {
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

export function turns(rng, n) {
  return Array.from({ length: n }, () => {
    const ms = rng.int(3_000, 20_000);
    const at = () => rng.int(300, ms - 600);
    const sounds = [];
    if (rng.next() < 0.6) sounds.push({ kind: 'echo', at: at(), ms: rng.int(300, 2_000) });
    if (rng.next() < 0.15) sounds.push({ kind: 'cough', at: at(), ms: rng.int(80, 200) });
    if (rng.next() < 0.25) sounds.push({ kind: 'backchannel', at: at(), ms: rng.int(180, 420) });
    if (rng.next() < 0.3) sounds.push({ kind: 'interruption', at: at(), ms: rng.int(1_000, 4_000) });
    return { ms, sounds: sounds.sort((a, b) => a.at - b.at) };
  });
}

export const POLICIES = ['ignore the mic while the agent speaks', 'stop on any sound, no echo cancellation', 'stop after 200 ms of speech, echo cancelled', 'duck after 150 ms, stop after 500 ms, echo cancelled'];

export function bargeIn(turn, policy) {
  const out = { ducks: [] };
  const i = POLICIES.indexOf(policy);
  for (const s of turn.sounds) {
    if (i === 0 || (i >= 2 && s.kind === 'echo')) continue;
    const duck = i === 3 && s.ms >= 150 ? s.at + 150 : undefined;
    const stop = i === 1 ? s.at + 30 : i === 2 ? (s.ms >= 200 ? s.at + 200 : undefined) : s.ms >= 500 ? s.at + 500 : undefined;
    if (duck !== undefined && duck < turn.ms) out.ducks.push({ at: duck, by: s.kind });
    if (stop !== undefined && stop < turn.ms) return { ...out, stop: { at: stop, by: s.kind } };
  }
  return out;
}

export const WORDS_PER_SECOND = 2.6;
export const HISTORIES = ['keep the response as generated', 'truncate to the audio the client received', 'truncate to the audio played'];

// The book's model: audio arrives at 4x real time, and the stop time is the playback position.
export function unheardMs(turn, stopAt, history) {
  if (history === HISTORIES[0]) return turn.ms - stopAt;
  if (history === HISTORIES[1]) return Math.min(turn.ms, 4 * stopAt) - stopAt;
  return 0;
}

export const words = (ms) => Math.round((ms / 1000) * WORDS_PER_SECOND);

export function afterStops(history, seed = 950, n = 1000) {
  const stops = turns(mulberry32(seed), n).flatMap((t) => {
    const o = bargeIn(t, POLICIES[3]);
    return o.stop?.by === 'interruption' ? [{ t, at: o.stop.at }] : [];
  });
  const ws = stops.map((s) => words(unheardMs(s.t, s.at, history)));
  return { stops: stops.length, average: ws.reduce((a, b) => a + b, 0) / ws.length, most: Math.max(...ws), tenOrMore: ws.filter((w) => w >= 10).length };
}

export const ANSWER = 'Sure, I can help you move your contract. First, give us the new address and your moving date. Then, on the day you move, send a meter reading from the old flat. After that, bills go to the new address.';
export const WORDS = ANSWER.split(' ');
export const QUESTION = 'Sorry, can it start on Monday?';
export const CALL = { ms: Math.round((WORDS.length / WORDS_PER_SECOND) * 1000), sounds: [{ kind: 'interruption', at: 2_600, ms: 1_800 }] };

export function callAfterStop(turn, history) {
  const { stop, ducks } = bargeIn(turn, POLICIES[3]);
  const total = words(turn.ms);
  const heard = total - words(turn.ms - stop.at);
  const unheard = words(unheardMs(turn, stop.at, history));
  return {
    duckAt: ducks[0]?.at,
    stopAt: stop.at,
    heard,
    received: heard + words(unheardMs(turn, stop.at, HISTORIES[1])),
    kept: heard + unheard,
    unheard,
    audioEndMs: history === HISTORIES[0] ? null : stop.at + unheardMs(turn, stop.at, history),
    text: WORDS.slice(0, heard + unheard).join(' '),
  };
}

// Scripted stand-in for the model: it refers back to anything its history says was heard.
export function nextReply(history) {
  return history.includes('meter reading')
    ? 'Yes, Monday works. As I mentioned, send a meter reading from the old flat on the day you move.'
    : 'Yes, Monday works. What is the new address? And on Monday, send us a meter reading from the old flat.';
}

const LABELS = ['Keep the whole answer', 'Cut at the audio received', 'Cut at the audio played'];
const secs = (ms) => `${+(ms / 1000).toFixed(2)} s`;

function show(vp, h) {
  const r = callAfterStop(CALL, HISTORIES[h]);
  const s = afterStops(HISTORIES[h]);
  const event = r.audioEndMs === null
    ? 'Nothing. No truncate event is sent.'
    : JSON.stringify({ type: 'conversation.item.truncate', item_id: 'item_ulrich', content_index: 0, audio_end_ms: r.audioEndMs }, null, 1);
  vp.querySelector('[data-out]').innerHTML = `
    <p class="dk-m-0">Ulrich starts talking at ${secs(CALL.sounds[0].at)}. The agent's voice dips at ${secs(r.duckAt)} and stops at ${secs(r.stopAt)}.</p>
    <p class="dk-m-t8"><strong>Played, so Ulrich heard it (${r.heard} words):</strong> ${WORDS.slice(0, r.heard).join(' ')}</p>
    <p class="dk-m-t6"><strong>Reached the page, never played (${r.received - r.heard}):</strong> <span class="dk-muted">${WORDS.slice(r.heard, r.received).join(' ')}</span></p>
    <p class="dk-m-t6"><strong>Not sent yet (${WORDS.length - r.received}):</strong> <span class="dk-faint">${WORDS.slice(r.received).join(' ')}</span></p>
    <p class="dk-m-t10"><strong>Sent after the stop:</strong></p>
    <pre class="dk-m-t4 dk-p-8 dk-r-6 dk-bg-surface-2 dk-mono dk-fs-12 dk-pre-wrap dk-break">${event}</pre>
    <p class="dk-m-t10"><strong>The agent's history says Ulrich heard ${r.kept} words:</strong> "${r.text}"</p>
    <p class="dk-m-t10"><strong>Ulrich:</strong> ${QUESTION}<br><strong>Agent:</strong> ${nextReply(r.text)}</p>`;
  vp.querySelector('[data-status]').innerHTML = status(
    `${r.unheard} of the ${r.kept} words in the history were never played. Over the book's ${s.stops} interrupted turns: ${s.average.toFixed(1)} such words on average, ${s.most} at most, ${s.tenOrMore} turns with 10 or more.`,
    r.unheard ? 'bad' : 'ok',
  );
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const choices = fixed ? [2] : [0, 1];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">The agent's answer is ${WORDS.length} words, ${(CALL.ms / 1000).toFixed(1)} s of speech, and its audio reaches the page four times faster than it plays. Ulrich cuts in. ${fixed
      ? "After the stop, the page reads its audio clock and cuts the agent's history at the audio it played."
      : "After the stop, the history keeps the whole answer, or is cut at the audio the page had received."}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${choices.map((h, k) => btn(LABELS[h], `data-run data-h="${h}"`, k === 0)).join('')}</div>
    <div class="dk-mt-10 dk-fs-13 dk-lh-15 dk-break" data-out></div>
    <p class="dk-m-t10 dk-fs-13 dk-lh-15" role="status" data-status></p>`;
  vp.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => show(vp, Number(b.dataset.h))));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
