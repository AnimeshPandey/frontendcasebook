import { wireToggleDemo, PRM } from './_demo-utils.js';
import { btn, status } from './kit/kit.js';

export const LADDER = [400, 800, 1500, 3000, 6000];
export const SEGMENT_S = 4;
export const SEGMENTS = 75;
export const TICKS_PER_S = 10;
export const SEEDS = 100;
export const DEMO_SEED = 69;
export const DROP_S = 15;
export const CHART_S = 90;
export const BUFFERS = {
  vod: { maxBufferS: 60, reservoir: 8, cushion: 54, label: 'Up to 60 s ahead, on demand' },
  live: { maxBufferS: 12, reservoir: 4, cushion: 11, label: 'Up to 12 s ahead, live-like' },
};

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

// Per-second kbps that switches between regimes of about 5, 2 and 0.6 Mbps, as in the book.
export function makeTrace(seed, seconds = 600) {
  const rng = mulberry32(seed);
  const means = [5000, 2000, 600];
  let regime = 0;
  const out = [];
  for (let s = 0; s < seconds; s++) {
    if (rng.next() < 0.03) regime = rng.int(0, 2);
    out.push(Math.round(means[regime] * (0.6 + 0.8 * rng.next())));
  }
  return out;
}

const highestBelow = (kbps) => Math.max(0, LADDER.filter((b) => b <= kbps).length - 1);
export const throughputRule = (c) => (c.throughputs.length ? highestBelow(0.9 * c.throughputs.at(-1)) : 0);
export const bufferRule = (reservoir, cushion) => (c) => {
  if (c.buffer <= reservoir) return 0;
  if (c.buffer >= cushion) return LADDER.length - 1;
  return Math.floor(((c.buffer - reservoir) / (cushion - reservoir)) * (LADDER.length - 1));
};
export const ruleFor = (mode, cap) => (mode === 'fixed' ? bufferRule(BUFFERS[cap].reservoir, BUFFERS[cap].cushion) : throughputRule);

export function createPlayer(trace, rule, maxBufferS) {
  const link = (tick) => trace[Math.floor(tick / TICKS_PER_S) % trace.length];
  const total = SEGMENTS * SEGMENT_S * TICKS_PER_S;
  const p = { tick: 0, buffer: 0, played: 0, playing: false, startup: -1, stallTicks: 0, dl: null, bitrates: [], throughputs: [], segments: [], stalls: [], history: [], done: false };
  p.step = () => {
    if (p.done) return;
    const tick = p.tick;
    if (!p.dl && p.bitrates.length < SEGMENTS && p.buffer < maxBufferS * TICKS_PER_S) {
      const bufferS = p.buffer / TICKS_PER_S;
      const index = rule({ buffer: bufferS, throughputs: p.throughputs });
      p.dl = { number: p.bitrates.length + 1, index, kbps: LADDER[index], left: LADDER[index] * SEGMENT_S, start: tick, bufferS, measured: p.throughputs.at(-1) };
    }
    if (p.dl) {
      p.dl.left -= link(tick) / TICKS_PER_S;
      if (p.dl.left <= 0) {
        p.throughputs.push((p.dl.kbps * SEGMENT_S) / ((tick + 1 - p.dl.start) / TICKS_PER_S));
        p.bitrates.push(p.dl.kbps);
        p.segments.push({ ...p.dl, end: tick + 1 });
        p.buffer += SEGMENT_S * TICKS_PER_S;
        p.dl = null;
      }
    }
    if (!p.playing && p.buffer > 0 && (p.buffer >= SEGMENT_S * TICKS_PER_S || p.bitrates.length === SEGMENTS)) {
      p.playing = true;
      if (p.startup < 0) p.startup = tick + 1;
    }
    if (p.playing) {
      p.buffer--;
      p.played++;
      if (p.buffer === 0 && p.played < total) {
        p.playing = false;
        p.stalls.push({ at: p.played / TICKS_PER_S, start: tick + 1, ticks: 0, segment: { ...p.dl } });
      }
    } else if (p.startup >= 0) {
      p.stallTicks++;
      p.stalls.at(-1).ticks++;
    }
    p.tick++;
    if (p.tick % TICKS_PER_S === 0) p.history.push({ link: link(tick), buffer: p.buffer / TICKS_PER_S, kbps: p.dl ? p.dl.kbps : p.bitrates.at(-1) ?? 0, stalled: !p.playing && p.startup >= 0 });
    p.done = p.played >= total;
  };
  return p;
}

export function summarize(p) {
  return {
    stalls: p.stalls.length,
    stallS: p.stallTicks / TICKS_PER_S,
    kbps: Math.round(p.bitrates.reduce((a, b) => a + b, 0) / p.bitrates.length),
    switches: p.bitrates.slice(1).filter((b, i) => b !== p.bitrates[i]).length,
    wallS: p.tick / TICKS_PER_S,
  };
}

export function simulate(trace, rule, maxBufferS) {
  const p = createPlayer(trace, rule, maxBufferS);
  while (!p.done) p.step();
  return p;
}

const cache = new Map();
export function score(mode, cap) {
  const key = `${mode}-${cap}`;
  if (!cache.has(key)) {
    let stalls = 0;
    let kbps = 0;
    let switches = 0;
    for (let seed = 0; seed < SEEDS; seed++) {
      const s = summarize(simulate(makeTrace(seed), ruleFor(mode, cap), BUFFERS[cap].maxBufferS));
      stalls += s.stalls;
      kbps += s.kbps;
      switches += s.switches;
    }
    cache.set(key, { stalls, kbps: Math.round(kbps / SEEDS), switches: (switches / SEEDS).toFixed(1) });
  }
  return cache.get(key);
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NAME = { broken: 'last-download rule', fixed: 'buffer rule' };
const MAX_KBPS = 7000;

const zone = (b, c) => (b <= c.reservoir ? `at or under the ${c.reservoir} s reservoir, so the lowest quality` : b >= c.cushion ? `past the ${c.cushion} s cushion, so the top quality` : `between the ${c.reservoir} s reservoir and the ${c.cushion} s cushion`);
export function explain(mode, cap, p) {
  const s = summarize(p);
  const other = mode === 'fixed' ? 'broken' : 'fixed';
  const o = summarize(simulate(makeTrace(DEMO_SEED), ruleFor(other, cap), BUFFERS[cap].maxBufferS));
  const [mine, theirs] = [score(mode, cap), score(other, cap)];
  const first = p.stalls[0];
  const head = s.stalls ? plural(s.stalls, 'stall') : 'No stalls';
  let why = '';
  if (first) {
    const seg = p.segments.find((x) => x.number === first.segment.number);
    const because = mode === 'fixed' ? `, ${zone(seg.bufferS, BUFFERS[cap])}` : `, because the last download had run at ${Math.round(seg.measured)} kbps`;
    why = ` Segment ${seg.number} was picked at ${seg.kbps} kbps with ${seg.bufferS.toFixed(1)} s buffered${because}. It is ${((seg.kbps * SEGMENT_S) / 8000).toFixed(1)} MB, and it took ${((seg.end - seg.start) / TICKS_PER_S).toFixed(1)} s to arrive.`;
  } else if (mode === 'fixed') {
    const low = p.bitrates.findIndex((b) => b !== LADDER[0]);
    why = ` The first ${low} segments came at ${LADDER[0]} kbps while the buffer filled, so when the network fell, ${DROP_S} s after Play, ${p.history[DROP_S - 1].buffer.toFixed(1)} s were buffered.`;
  }
  const spin = first ? `, ${s.stallS.toFixed(1)} s of spinner, the first at ${clock(first.at)} of the video` : '';
  const rest = `${spin}. Mean bitrate ${s.kbps} kbps, ${plural(s.switches, 'quality switch', 'quality switches')}.${why} The ${NAME[other]} on this network: ${plural(o.stalls, 'stall')} at ${o.kbps} kbps. Across the book's ${SEEDS} networks with this buffer: ${mine.stalls} stalls for the ${NAME[mode]} and ${theirs.stalls} for the ${NAME[other]}, with ${mine.switches} quality switches per video against ${theirs.switches}.`;
  return { head, rest, text: head + rest };
}

const SVG = (h, inner) => `<svg viewBox="0 0 100 ${h}" preserveAspectRatio="none" height="${h}" class="dk-block dk-w-full dk-bg dk-border" aria-hidden="true" focusable="false">${inner}</svg>`;
const swatch = (shape) => `<svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true" focusable="false">${shape}</svg> `;
const LEGEND = [
  ['network', '<rect x="0.5" y="0.5" width="13" height="9" class="dk-muted" fill="currentColor" fill-opacity=".25" stroke="currentColor"></rect>'],
  ['quality fetched', '<rect y="3" width="14" height="3" class="dk-ink" fill="currentColor"></rect>'],
  ['stalled', '<rect width="14" height="10" class="dk-bad" fill="currentColor" fill-opacity=".4"></rect>'],
];

function setup(vp, mode, ui) {
  clearInterval(ui.timer);
  ui.timer = 0;
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13">A 5-minute video in 4 s segments, each stored at ${LADDER.join(', ')} kbps. The network is number ${DEMO_SEED} of the book's ${SEEDS}: about 5 Mbps for the first ${DROP_S} s, then about 0.6 Mbps for over a minute. ${fixed
      ? 'Before each segment the player looks at how many seconds are buffered: the lowest quality up to the reservoir, the top one from the cushion, steps in between.'
      : 'Before each segment the player takes the speed of the last download, keeps 90% of it, and picks the highest quality under that.'}</p>
    <fieldset class="dk-min-w-0 dk-m-t8 dk-p-0 dk-border-0 dk-fs-13">
      <legend class="dk-p-0 dk-fw-700">Buffer</legend>
      ${Object.entries(BUFFERS).map(([v, b]) => `<label class="dk-flex dk-gap-8 dk-items-center dk-p-4-0"><input type="radio" name="spts-cap" value="${v}"${v === ui.cap ? ' checked' : ''} class="dk-flex-none dk-m-0 dk-accent"><span class="dk-flex-1 dk-min-w-0">${b.label} (reservoir ${b.reservoir} s, cushion ${b.cushion} s)</span></label>`).join('')}
    </fieldset>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">${btn('Play the video', 'data-run', true)}${PRM ? '' : btn('Skip to the end', 'data-skip')}</div>
    <p class="dk-m-t6 dk-fs-12 dk-muted">${PRM ? 'Reduced motion is on, so Play shows the whole video at once.' : 'Plays at 20 times real speed, slowing to 2 times while the video is stalled.'}</p>
    <div data-live class="dk-mt-10 dk-fs-13 dk-lh-15">
      <p class="dk-m-0 dk-flex dk-wrap dk-gap-8"><span data-clock>Video 0:00 of 5:00</span><span data-state>Press Play</span><span data-net></span></p>
      <p class="dk-m-t6" data-buf-text>Buffered: 0.0 s</p>
      <meter data-buf-bar class="dk-block dk-w-full" min="0" max="${BUFFERS[ui.cap].maxBufferS}" value="0" aria-hidden="true"></meter>
      <p class="dk-m-t6 dk-break" data-fetch></p>
      <p class="dk-m-t4 dk-break dk-muted" data-why></p>
      <p class="dk-m-t6" data-count></p>
    </div>
    <div data-charts class="dk-mt-10 dk-fs-12 dk-muted">
      <p class="dk-m-b4">The first ${CHART_S} s after Play. Network speed and the quality being fetched, 0 to 7 Mbps:</p>
      <div data-net-chart></div>
      <p class="dk-m-t8 dk-mb-4">Seconds of video buffered, 0 to <span data-cap-s>${BUFFERS[ui.cap].maxBufferS}</span> s:</p>
      <div data-buf-chart></div>
      <p class="dk-flex dk-between dk-m-t4"><span>0 s</span><span>time since Play</span><span>${CHART_S} s</span></p>
      <p class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-m-t6">${LEGEND.map(([label, shape]) => `<span>${swatch(shape)}${label}</span>`).join('')}</p>
    </div>
    <div data-out role="status" class="dk-mt-10 dk-fs-13 dk-lh-15"></div>`;

  const $ = (sel) => vp.querySelector(sel);
  const runBtn = $('[data-run]');
  const skipBtn = $('[data-skip]');
  const out = $('[data-out]');
  let p = null;
  let told = 0;

  const draw = () => {
    const cap = BUFFERS[ui.cap].maxBufferS;
    const h = p.history.slice(0, CHART_S);
    const x = (i) => ((Math.min(i, CHART_S) * 100) / CHART_S).toFixed(2);
    const y = (v, top, H) => (H - (Math.min(v, top) / top) * H).toFixed(2);
    const area = h.length ? `0,80 ${h.map((r, i) => `${x(i)},${y(r.link, MAX_KBPS, 80)} ${x(i + 1)},${y(r.link, MAX_KBPS, 80)}`).join(' ')} ${x(h.length)},80` : '';
    const picked = h.map((r, i) => `${x(i)},${y(r.kbps, MAX_KBPS, 80)} ${x(i + 1)},${y(r.kbps, MAX_KBPS, 80)}`).join(' ');
    const stalls = (H) => p.stalls.map((s) => `<rect x="${x(s.start / TICKS_PER_S)}" y="0" width="${Math.max(0.8, (s.ticks / TICKS_PER_S) * (100 / CHART_S)).toFixed(2)}" height="${H}" class="dk-bad" fill="currentColor" fill-opacity=".4"></rect>`).join('');
    const now = p.tick / TICKS_PER_S > CHART_S ? '' : `<line x1="${x(p.tick / TICKS_PER_S)}" x2="${x(p.tick / TICKS_PER_S)}" y1="0" y2="200" class="dk-ink" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"></line>`;
    $('[data-net-chart]').innerHTML = SVG(80, `${stalls(80)}<polygon points="${area}" class="dk-muted" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1" vector-effect="non-scaling-stroke"></polygon><polyline points="${picked}" class="dk-ink" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"></polyline>${now}`);
    const buf = h.map((r, i) => `${x(i + 1)},${y(r.buffer, cap, 48)}`).join(' ');
    $('[data-buf-chart]').innerHTML = SVG(48, `${stalls(48)}<polyline points="0,48 ${buf}" class="dk-ink" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke"></polyline>${now}`);
    $('[data-cap-s]').textContent = cap;

    const last = p.history.at(-1);
    const stalled = !p.playing && p.startup >= 0 && !p.done;
    $('[data-clock]').textContent = `Video ${clock(p.played / TICKS_PER_S)} of 5:00`;
    $('[data-state]').innerHTML = p.done ? status('Finished', p.stalls.length ? 'warn' : 'ok') : stalled ? status('Stalled: spinner on screen', 'bad') : p.playing ? status('Playing', 'ok') : 'Starting';
    $('[data-net]').textContent = last ? `Network now ${(last.link / 1000).toFixed(1)} Mbps` : '';
    $('[data-buf-text]').textContent = `Buffered: ${(p.buffer / TICKS_PER_S).toFixed(1)} s of at most ${cap} s`;
    const meter = $('[data-buf-bar]');
    meter.max = cap;
    meter.value = p.buffer / TICKS_PER_S;
    const d = p.dl;
    $('[data-fetch]').textContent = d
      ? `Fetching segment ${d.number} of ${SEGMENTS} at ${d.kbps} kbps: ${Math.floor(100 * (1 - d.left / (d.kbps * SEGMENT_S)))}% after ${((p.tick - d.start) / TICKS_PER_S).toFixed(1)} s`
      : p.bitrates.length === SEGMENTS ? `All ${SEGMENTS} segments fetched` : 'Buffer full, waiting before the next fetch';
    $('[data-why]').textContent = !d ? '' : fixed
      ? `Picked because ${d.bufferS.toFixed(1)} s were buffered when it started, ${zone(d.bufferS, BUFFERS[ui.cap])}.`
      : d.measured ? `Picked because the last download ran at ${Math.round(d.measured)} kbps, and 90% of that is ${Math.round(0.9 * d.measured)}.` : 'The first segment: nothing measured yet, so the lowest quality.';
    $('[data-count]').textContent = `Stalls so far: ${p.stalls.length} (${(p.stallTicks / TICKS_PER_S).toFixed(1)} s). Quality switches: ${summarize(p).switches || 0}.`;
  };

  const finish = () => {
    clearInterval(ui.timer);
    ui.timer = 0;
    draw();
    runBtn.textContent = 'Play again';
    const s = summarize(p);
    const e = explain(mode, ui.cap, p);
    out.innerHTML = `${status(e.head, s.stalls ? 'bad' : 'ok')}${e.rest}`;
  };

  const fresh = () => {
    clearInterval(ui.timer);
    p = createPlayer(makeTrace(DEMO_SEED), ruleFor(mode, ui.cap), BUFFERS[ui.cap].maxBufferS);
    told = 0;
    out.textContent = '';
  };

  const tick = () => {
    if (!vp.isConnected) { clearInterval(ui.timer); return; }
    const n = !p.playing && p.startup >= 0 ? 1 : TICKS_PER_S;
    for (let i = 0; i < n && !p.done; i++) p.step();
    if (p.stalls.length > told) {
      told = p.stalls.length;
      const s = p.stalls.at(-1);
      out.textContent = `Stalled at ${clock(s.at)} of the video: segment ${s.segment.number}, at ${s.segment.kbps} kbps, is still downloading.`;
    }
    if (p.done) finish();
    else draw();
  };

  const play = () => {
    runBtn.textContent = 'Pause';
    ui.timer = setInterval(tick, 50);
  };

  runBtn.addEventListener('click', () => {
    if (PRM) {
      fresh();
      while (!p.done) p.step();
      finish();
      return;
    }
    if (ui.timer) {
      clearInterval(ui.timer);
      ui.timer = 0;
      runBtn.textContent = 'Resume';
      return;
    }
    if (!p || p.done) fresh();
    play();
  });
  if (skipBtn) skipBtn.addEventListener('click', () => {
    if (!p || p.done) fresh();
    while (!p.done) p.step();
    finish();
  });
  vp.querySelectorAll('[name="spts-cap"]').forEach((el) => el.addEventListener('change', () => {
    ui.cap = el.value;
    clearInterval(ui.timer);
    ui.timer = 0;
    p = null;
    runBtn.textContent = 'Play the video';
    $('[data-net-chart]').innerHTML = '';
    $('[data-buf-chart]').innerHTML = '';
    $('[data-state]').textContent = 'Press Play';
    out.textContent = `Buffer set to ${BUFFERS[ui.cap].label.toLowerCase()}. Press Play.`;
  }));
}

export function initDemo(root) {
  const ui = { cap: 'vod', timer: 0 };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
