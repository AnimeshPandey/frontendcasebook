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
    int(min, max) {
      return min + Math.floor(this.next() * (max - min + 1));
    },
  };
}

// Book chapter 105's model: $ per million input tokens; writes 1.25x (5 minutes) or 2x (1 hour), reads 0.1x.
export const PRICE = { input: 3, write5m: 3.75, write1h: 6, read: 0.3 };
export const LOOKBACK = 20;
export const TOOLS = 6_000;
export const SYSTEM = 3_500;

const fnv = (h, s) => {
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return Math.imul(h ^ 0x7c, 16777619) >>> 0;
};

// An entry exists only where a breakpoint wrote one; each breakpoint looks back 20 blocks for a live entry.
export function prefixCache(ttl) {
  const live = new Map();
  return (at, blocks, breakpoints = [blocks.length - 1]) => {
    const keys = [];
    const cum = [];
    let h = 2166136261;
    let total = 0;
    for (const b of blocks) {
      h = fnv(h, b.id);
      total += b.tokens;
      keys.push(h);
      cum.push(total);
    }
    let hit = -1;
    for (const bp of breakpoints)
      for (let i = bp; i > bp - LOOKBACK && i >= 0; i--)
        if ((live.get(keys[i]) ?? -1) > at) {
          hit = Math.max(hit, i);
          break;
        }
    if (hit >= 0) live.set(keys[hit], at + ttl);
    for (const bp of breakpoints) live.set(keys[bp], at + ttl);
    const cached = cum[Math.max(...breakpoints)];
    const read = hit >= 0 ? cum[hit] : 0;
    return { read, write: cached - read, input: total - cached };
  };
}

export const cost = (u, ttl = 300) => (u.read * PRICE.read + u.write * (ttl > 300 ? PRICE.write1h : PRICE.write5m) + u.input * PRICE.input) / 1e6;
export const ttftMs = (u) => 200 + (u.write + u.input) * 0.08 + u.read * 0.008;

export function conversations(rng, n) {
  return Array.from({ length: n }, () =>
    Array.from({ length: rng.int(4, 20) }, () => ({
      gap: rng.next() < 0.15 ? rng.int(360, 2_400) : rng.int(5, 90),
      user: rng.int(150, 500),
      doc: rng.next() < 0.25 ? rng.int(2_000, 6_000) : 0,
      reply: rng.int(300, 900),
    })),
  );
}

export const LAYOUTS = {
  off: 'no caching',
  clock: 'the current time at the top of the system prompt',
  shuffle: 'tools listed in a new order on 30% of requests',
  stable: 'stable prefix, the time in the latest message',
  hour: 'stable prefix, 1-hour cache',
};

const firstChange = (a, b) => a.findIndex((x, i) => x.id !== b[i]?.id);

// The book's layout(), plus a miss count by cause and one conversation's requests for the list.
export function layout(rng, convs, key, trace = -1) {
  const ttl = key === 'hour' ? 3_600 : 300;
  let read = 0;
  let total = 0;
  let dollars = 0;
  const ttfts = [];
  const misses = { first: 0, tools: 0, system: 0, expired: 0 };
  const turns = [];
  convs.forEach((conv, c) => {
    const cache = prefixCache(ttl);
    const history = [];
    let at = 0;
    let order = 0;
    let prev = [];
    conv.forEach((turn, k) => {
      at += turn.gap;
      if (key === 'shuffle' && k > 0 && rng.next() < 0.3) order++;
      history.push({ id: `user${k}`, tokens: turn.user + turn.doc });
      const blocks = [{ id: `tools/${order}`, tokens: TOOLS }, { id: key === 'clock' ? `system@${at}` : 'system', tokens: SYSTEM }, ...history];
      const size = blocks.reduce((s, b) => s + b.tokens, 0);
      const u = key === 'off' ? { read: 0, write: 0, input: size } : cache(at, blocks);
      const at0 = firstChange(blocks, prev);
      const why = key === 'off' ? 'off' : u.read ? 'hit' : k === 0 ? 'first' : at0 === 0 ? 'tools' : at0 === 1 ? 'system' : 'expired';
      if (why in misses) misses[why]++;
      read += u.read;
      total += size;
      dollars += cost(u, ttl);
      ttfts.push(ttftMs(u));
      if (c === trace) turns.push({ turn: k + 1, gap: turn.gap, ...u, cents: cost(u, ttl) * 100, why });
      history.push({ id: `reply${k}`, tokens: turn.reply });
      prev = blocks;
    });
  });
  ttfts.sort((a, b) => a - b);
  return { readShare: read / total, dollarsPer1000: (dollars / convs.length) * 1_000, p50: ttfts[Math.floor(ttfts.length / 2)], p95: ttfts[Math.floor(ttfts.length * 0.95)], requests: ttfts.length, misses, turns };
}

let convs = null;
const memo = new Map();
export const SAMPLE = 4;
// Seeds as in the book's demo.ts, so the totals match its table.
export function run(key) {
  convs ??= conversations(mulberry32(105), 2_000);
  if (!memo.has(key)) memo.set(key, layout(mulberry32(1050), convs, key, SAMPLE));
  return memo.get(key);
}
export const longestGap = () => (run('off'), Math.max(...convs.flatMap((c) => c.slice(1).map((t) => t.gap))));

const n = (x) => x.toLocaleString('en-US');
const pct = (x) => `${(100 * x).toFixed(1)}%`;
const usd = (x) => `$${Math.round(x)}`;
const sec = (ms) => `${(ms / 1_000).toFixed(2)} s`;
const ago = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`);
const cents = (turns) => (turns.reduce((s, t) => s + Math.round(t.cents * 100), 0) / 100).toFixed(2);

const WHY = {
  first: 'first request: nothing stored yet, so the whole prompt was written',
  hit: 'matched the last request to its end; only the reply and the new message were written',
  tools: 'the tools came in a new order, so nothing matched from the first block on',
  system: 'the time at the top of the system prompt had changed, so the start no longer matched',
  expired: 'the gap outlasted the 5-minute lifetime, so nothing stored was left',
};

export function summary(key) {
  const r = run(key);
  const off = run('off');
  const diff = Math.round(r.dollarsPer1000) - Math.round(off.dollarsPer1000);
  const head = status(`${pct(r.readShare)} of prompt tokens read from the cache, ${usd(r.dollarsPer1000)} per 1,000 conversations.`, key === 'clock' || key === 'shuffle' ? 'bad' : 'ok');
  const vsOff = `With caching off the same 2,000 conversations cost ${usd(off.dollarsPer1000)} per 1,000, so this is $${Math.abs(diff)} ${diff > 0 ? 'more' : 'less'}.`;
  const ttft = `Wait for the first token, in the book's estimate: ${sec(r.p50)} median, ${sec(r.p95)} at the 95th percentile (${sec(off.p50)} and ${sec(off.p95)} with caching off).`;
  const m = r.misses;
  const cause = {
    clock: `${n(m.system)} of ${n(r.requests)} requests missed because the time had changed, and each wrote the whole prompt to the cache again at 1.25 times the input price.`,
    shuffle: `${n(m.tools)} of ${n(r.requests)} requests missed because the tools came in a new order, and ${n(m.expired)} more because the stored copy had expired.`,
    stable: `${n(m.expired)} of ${n(r.requests)} requests missed because a gap of more than 5 minutes outlasted the stored copy.`,
    hour: `${n(m.expired)} of ${n(r.requests)} requests found the stored copy expired: the longest gap is ${ago(longestGap())}. Each write costs 2 times the input price instead of 1.25 times.`,
  }[key];
  return { r, html: `${head} ${vsOff} ${cause} ${ttft}` };
}

function list(r) {
  return `<p class="dk-m-t10 dk-fs-12 dk-muted">One of the conversations, request by request: tokens read from the cache, tokens written to it, and the input cost of that request.</p>
    <ul class="dk-list-none dk-m-0 dk-p-0 dk-fs-13 dk-tabular">${r.turns.map((t) => `<li class="dk-p-6-0 dk-border-t"><span class="dk-fw-600">Turn ${t.turn}</span>${t.turn > 1 ? `, ${ago(t.gap)} after the last` : ''}: read ${status(n(t.read), t.read ? 'ok' : 'bad')}, wrote ${n(t.write)}, ${t.cents.toFixed(2)}¢<br><span class="dk-fs-12 dk-muted">${WHY[t.why]}</span></li>`).join('')}</ul>
    <p class="dk-m-t6 dk-fs-13">This conversation: ${cents(r.turns)}¢ of input, against ${cents(run('off').turns)}¢ with caching off.</p>`;
}

const MODES = {
  broken: {
    how: 'Caching is on. The system prompt starts with the current time, to the second, and the tool list is put together in whatever order its permission checks finish.',
    runs: [['clock', 'Replay with the time at the top'], ['shuffle', 'Replay with the time moved, tools unsorted']],
  },
  fixed: {
    how: 'Caching is on. Tools are sorted by name, the system prompt never changes, and the time goes in the latest message.',
    runs: [['stable', 'Replay with a stable start'], ['hour', 'Replay with a 1-hour cache']],
  },
};

function setup(vp, mode) {
  const m = MODES[mode];
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13 dk-lh-15">A support assistant sends ${n(TOOLS)} tokens of tool definitions, a ${n(SYSTEM)}-token system prompt and the conversation so far with every message. The replay is the book's 2,000 conversations of 4 to 20 turns, where 15% of the gaps between turns last 6 to 40 minutes. ${m.how}</p>
    <p class="dk-m-t6 dk-fs-12 dk-muted">Input costs $${PRICE.input} per million tokens. A cache write costs 1.25 times that, or 2 times for a 1-hour lifetime, and a cache read 0.1 times.</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${m.runs.map(([key, label], i) => btn(label, `${i === 0 ? 'data-run ' : ''}data-layout="${key}"`, i === 0)).join('')}</div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" role="status" data-out>Press "${m.runs[0][1]}" to replay the 2,000 conversations.</div>
    <div data-list></div>`;
  for (const b of vp.querySelectorAll('[data-layout]')) {
    b.addEventListener('click', () => {
      const out = summary(b.dataset.layout);
      vp.querySelector('[data-out]').innerHTML = out.html;
      vp.querySelector('[data-list]').innerHTML = list(out.r);
    });
  }
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
