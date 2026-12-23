import { wireToggleDemo, PRM } from './_demo-utils.js';
import { status } from './kit/kit.js';

export const TILE = 256;
export const PAN = { frames: 1800, z: 12, w: 1024, h: 768, latency: 6, jitter: 6 };
export const LIMITS = {
  any: {},
  fifo: { slots: 6 },
  nearest: { slots: 6, nearest: true, cancel: true },
};
export const tileKey = (t) => `${t.z}/${t.x}/${t.y}`;

export function tilesInView(cx, cy, w, h, z, margin = 0) {
  const n = 2 ** z;
  const x0 = Math.floor((cx - w / 2) / TILE) - margin;
  const x1 = Math.floor((cx + w / 2 - 1) / TILE) + margin;
  const y0 = Math.max(0, Math.floor((cy - h / 2) / TILE) - margin);
  const y1 = Math.min(n - 1, Math.floor((cy + h / 2 - 1) / TILE) + margin);
  const seen = new Set();
  const out = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = { z, x: ((x % n) + n) % n, y };
      if (!seen.has(tileKey(t))) { seen.add(tileKey(t)); out.push(t); }
    }
  }
  return out;
}

export function createLru(capacity) {
  const items = new Set();
  return {
    get(key) {
      if (!items.delete(key)) return false;
      items.add(key);
      return true;
    },
    has: (key) => items.has(key),
    set(key) {
      items.delete(key);
      items.add(key);
      if (items.size > capacity) items.delete(items.values().next().value);
    },
    size: () => items.size,
  };
}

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

export function panPath(seed, frames, z) {
  const motion = mulberry32(seed);
  let cx = (2 ** z * TILE) / 2;
  let cy = cx;
  let vx = 0;
  let vy = 0;
  const path = [];
  for (let f = 0; f < frames; f++) {
    if (motion.next() < 0.02) { vx = -vx; vy = -vy; }
    vx = Math.max(-40, Math.min(40, vx + (motion.next() - 0.5) * 8));
    vy = Math.max(-40, Math.min(40, vy + (motion.next() - 0.5) * 8));
    cx += vx;
    cy += vy;
    path.push([cx, cy]);
  }
  return path;
}

export function loadTiles(path, o, network, onFrame) {
  const cache = createLru(o.capacity);
  const inflight = new Map();
  let queue = new Map();
  const r = { lookups: 0, hits: 0, blank: 0, requests: 0, framesWithBlank: 0, cancelled: 0 };
  // Re-setting a queued key keeps its place, so the queue stays first come, first served.
  const request = (t) => { if (!cache.has(tileKey(t)) && !inflight.has(tileKey(t))) queue.set(tileKey(t), t); };
  const pending = (key) => queue.has(key) || inflight.has(key);
  path.forEach(([cx, cy], f) => {
    for (const [key, at] of inflight) if (at <= f) { cache.set(key); inflight.delete(key); }
    const needed = tilesInView(cx, cy, o.w, o.h, o.z);
    let blankNow = 0;
    for (const t of needed) {
      r.lookups++;
      if (cache.get(tileKey(t))) r.hits++;
      else { blankNow++; request(t); }
    }
    r.blank += blankNow;
    if (blankNow) r.framesWithBlank++;
    const wanted = o.ring ? tilesInView(cx, cy, o.w, o.h, o.z, o.ring) : needed;
    wanted.forEach(request);
    if (o.cancel) {
      const keep = new Set(wanted.map(tileKey));
      for (const key of [...queue.keys(), ...inflight.keys()]) if (!keep.has(key) && (queue.delete(key) || inflight.delete(key))) r.cancelled++;
    }
    const far = (t) => Math.hypot((t.x + 0.5) * TILE - cx, (t.y + 0.5) * TILE - cy);
    if (o.nearest) queue = new Map([...queue].sort(([, a], [, b]) => far(a) - far(b)));
    for (const [key] of queue) {
      if (inflight.size >= (o.slots ?? Infinity)) break;
      queue.delete(key);
      inflight.set(key, f + o.latency + network.int(0, o.jitter));
      r.requests++;
    }
    if (onFrame) onFrame(cx, cy, needed, cache, pending);
  });
  return r;
}

export function run(ring, limit = {}, capacity = 256, onFrame) {
  const o = { ...PAN, capacity, ring, ...limit };
  return loadTiles(panPath(63, o.frames, o.z), o, mulberry32(64), onFrame);
}

export function record(ring, limit = {}) {
  const frames = [];
  const r = run(ring, limit, 256, (cx, cy, needed, cache, pending) => {
    const view = new Set(needed.map(tileKey));
    const s = { cx, cy, tiles: [], blank: 0, ready: 0, coming: 0, inView: view.size };
    for (const t of tilesInView(cx, cy, PAN.w, PAN.h, PAN.z, 1)) {
      const key = tileKey(t);
      const state = cache.has(key) ? (view.has(key) ? 'shown' : 'ready') : view.has(key) ? 'blank' : pending(key) ? 'coming' : '';
      if (state && state !== 'shown') s[state]++;
      if (state) s.tiles.push([t.x, t.y, state, pending(key)]);
    }
    frames.push(s);
  });
  return { r, frames };
}

// Skips the first screen's load, which is blank in both versions.
export function worstFrame(frames) {
  let best = Math.max(0, frames.findIndex((f) => f.blank === 0));
  for (let i = best; i < frames.length; i++) if (frames[i].blank > frames[best].blank) best = i;
  return best;
}

export const bars = (frames, size = 30) =>
  Array.from({ length: Math.ceil(frames.length / size) }, (_, i) => frames.slice(i * size, (i + 1) * size).reduce((n, f) => n + f.blank, 0));

const LOOK = {
  shown: 'background:var(--casebook-surface-2);border:1px solid var(--casebook-border);',
  ready: 'background:var(--casebook-surface-2);border:1px solid var(--casebook-border);opacity:.45;',
  blank: 'background:var(--casebook-critical);border:1px solid var(--casebook-critical);opacity:.75;',
  coming: 'border:2px dashed var(--casebook-warn);',
};
const OPTIONS = [['any', 'Any number at once'], ['fifo', '6 at a time, in the order asked'], ['nearest', '6 at a time, nearest the centre first, cancelling tiles left behind']];
const fmt = (n) => n.toLocaleString('en');
const pct = (n) => `${(n * 100).toFixed(3)}%`;
const swatch = (s) => `<span style="display:inline-block;width:12px;height:12px;margin-right:4px;vertical-align:-2px;box-sizing:border-box;${LOOK[s]}"></span>`;

const box = (x, y, w, h, look) => `<span style="position:absolute;left:${pct(x)};top:${pct(y)};width:${pct(w)};height:${pct(h)};box-sizing:border-box;${look}"></span>`;

// Tiles straddle the screen edge, so the on-screen layer is clipped to the screen.
function drawMap(el, s) {
  const W = PAN.w + 2 * TILE;
  const H = PAN.h + 2 * TILE;
  const [left, top] = [s.cx - W / 2, s.cy - H / 2];
  const [sl, st] = [s.cx - PAN.w / 2, s.cy - PAN.h / 2];
  const around = s.tiles.map(([x, y, state, pending]) => {
    const look = state === 'shown' || state === 'ready' ? LOOK.ready : pending ? LOOK.coming : '';
    return look ? box((x * TILE - left) / W, (y * TILE - top) / H, TILE / W, TILE / H, look) : '';
  });
  const screen = s.tiles.filter(([, , state]) => state === 'shown' || state === 'blank')
    .map(([x, y, state]) => box((x * TILE - sl) / PAN.w, (y * TILE - st) / PAN.h, TILE / PAN.w, TILE / PAN.h, LOOK[state]));
  el.innerHTML = `${around.join('')}<span style="position:absolute;left:${pct(TILE / W)};top:${pct(TILE / H)};width:${pct(PAN.w / W)};height:${pct(PAN.h / H)};overflow:hidden;background:var(--casebook-bg);">${screen.join('')}</span>`
    + box(TILE / W, TILE / H, PAN.w / W, PAN.h / H, 'border:2px solid var(--casebook-ink);');
}

function setup(vp, mode, ui) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A 1024 × 768 map at zoom 12 is dragged for ${fmt(PAN.frames)} frames, with flings and reversals. Each tile arrives 6 to 12 frames after its download starts. ${fixed ? 'The map asks for the tiles on screen and for one ring of tiles around them.' : 'The map asks for a tile only once it is on screen.'}</p>
    <fieldset style="min-width:0;margin:8px 0 0;padding:0;border:0;font-size:13px;">
      <legend style="padding:0;font-weight:700;">Downloads at a time</legend>
      ${OPTIONS.map(([v, t]) => `<label style="display:flex;flex-wrap:nowrap;gap:8px;align-items:center;min-height:32px;"><input type="radio" name="bmt-limit" value="${v}"${v === ui.limit ? ' checked' : ''} style="flex:none;margin:0;accent-color:var(--casebook-accent);"><span style="flex:1;min-width:0;">${t}</span></label>`).join('')}
    </fieldset>
    <button class="dk-btn dk-mt-8" type="button" data-run>Drag the map</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>
    <div data-view hidden style="font-size:13px;"></div>`;
  const out = vp.querySelector('[data-out]');
  const view = vp.querySelector('[data-view]');

  const go = () => {
    ui.ran = true;
    const limit = LIMITS[ui.limit];
    const none = record(0, limit);
    const ring = record(1, limit);
    const [mine, other] = fixed ? [ring, none] : [none, ring];
    const a = mine.r;
    const b = other.r;
    let more = fixed
      ? `Without the ring the same drag shows ${fmt(b.blank)}, from ${fmt(b.requests)} downloads.`
      : `With one ring around the view it shows ${fmt(b.blank)}, from ${fmt(b.requests)} downloads.`;
    if (fixed && ui.limit === 'fifo') more += ' Ring tiles asked for earlier, many already behind the drag, hold the 6 slots while tiles on screen wait at the back.';
    if (fixed && ui.limit === 'nearest') more += ` In the order asked, the same ring shows ${fmt(run(1, LIMITS.fifo).blank)}.`;
    out.innerHTML = `${status(`${fmt(a.blank)} blank tile-frames`, a.blank <= b.blank ? 'ok' : 'bad')}: a tile on screen was blank on ${fmt(a.framesWithBlank)} of ${fmt(PAN.frames)} frames. ${fmt(a.requests)} downloads${a.cancelled ? `, ${fmt(a.cancelled)} cancelled` : ''}; the cache answered ${((100 * a.hits) / a.lookups).toFixed(1)}% of lookups. ${more}`;

    const peak = worstFrame(none.frames);
    const top = Math.max(1, ...bars(none.frames), ...bars(ring.frames));
    view.hidden = false;
    view.innerHTML = `
      <div data-map aria-hidden="true" style="position:relative;width:100%;max-width:360px;aspect-ratio:6 / 5;overflow:hidden;margin-top:10px;border:1px solid var(--casebook-border);background:var(--casebook-bg);"></div>
      <p style="display:flex;flex-wrap:wrap;gap:4px 12px;margin:6px 0 0;font-size:12px;color:var(--casebook-ink-muted);"><span>Outlined box: the screen</span><span>${swatch('blank')}blank on screen</span><span>${swatch('coming')}on the way</span><span>${swatch('shown')}loaded</span></p>
      <label style="display:block;margin-top:8px;">Frame <span data-fnum></span>
        <input type="range" data-frame min="1" max="${PAN.frames}" value="${peak + 1}" style="display:block;width:100%;height:32px;margin:4px 0 0;accent-color:var(--casebook-accent);">
      </label>
      <p data-cap style="margin:4px 0 0;"></p>
      <p style="margin:10px 0 4px;font-size:12px;color:var(--casebook-ink-muted);">Blank tiles on screen, 30 frames to a bar, same scale in both versions. The first bar is the first screen loading.</p>
      <div aria-hidden="true" style="display:flex;align-items:flex-end;gap:1px;height:48px;border-bottom:1px solid var(--casebook-border);">${bars(mine.frames).map((v) => `<span style="flex:1;min-width:0;height:${((100 * v) / top).toFixed(1)}%;background:var(--casebook-critical);"></span>`).join('')}</div>
      <div aria-hidden="true" style="position:relative;height:6px;overflow:hidden;"><span data-mark style="position:absolute;top:0;width:2px;height:6px;background:var(--casebook-ink);"></span></div>
      ${PRM ? '' : '<button class="dk-btn dk-mt-8" type="button" data-play>Play the drag</button>'}`;

    const map = view.querySelector('[data-map]');
    const slider = view.querySelector('[data-frame]');
    const draw = () => {
      const f = Number(slider.value);
      const s = mine.frames[f - 1];
      drawMap(map, s);
      view.querySelector('[data-fnum]').textContent = `${fmt(f)} of ${fmt(PAN.frames)}`;
      view.querySelector('[data-cap]').textContent = `${s.blank} of ${s.inView} tiles on screen ${s.blank === 1 ? 'is' : 'are'} blank. Around the screen, ${s.ready} ${s.ready === 1 ? 'tile is' : 'tiles are'} loaded and ${s.coming} ${s.coming === 1 ? 'is' : 'are'} on the way.`;
      view.querySelector('[data-mark]').style.left = `calc(${(100 * (f - 1)) / (PAN.frames - 1)}% - 1px)`;
      slider.setAttribute('aria-valuetext', `Frame ${f}, ${s.blank} tiles blank on screen`);
    };
    slider.addEventListener('input', draw);
    draw();

    const play = view.querySelector('[data-play]');
    if (!play) return;
    let raf = 0;
    const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = 'Play the drag'; };
    play.addEventListener('click', () => {
      if (raf) { stop(); return; }
      if (Number(slider.value) >= PAN.frames) slider.value = '1';
      play.textContent = 'Pause';
      const tick = () => {
        if (!slider.isConnected) return;
        slider.value = String(Math.min(PAN.frames, Number(slider.value) + 3));
        draw();
        if (Number(slider.value) < PAN.frames) raf = requestAnimationFrame(tick);
        else stop();
      };
      raf = requestAnimationFrame(tick);
    });
  };

  vp.querySelector('[data-run]').addEventListener('click', go);
  vp.querySelectorAll('[name="bmt-limit"]').forEach((el) => el.addEventListener('change', () => {
    ui.limit = el.value;
    if (ui.ran) go();
  }));
  if (ui.ran) go();
}

export function initDemo(root) {
  const ui = { limit: 'any', ran: false };
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken', ui),
    renderFixed: (vp) => setup(vp, 'fixed', ui),
  });
}
