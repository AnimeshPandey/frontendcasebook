import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const KB_PER_MS = 5000 / 8 / 1000;
const RTT = 80;
const MENU = 6;
const GRID = 18;

// Urgency as in RFC 9218, 0 first. Chrome lifts only the first five large images.
export function resources(hinted) {
  return [
    { name: 'HTML', kb: 20, u: 0 },
    { name: 'CSS', kb: 40, u: 1, after: 'HTML' },
    ...Array.from({ length: MENU }, (_, i) => ({ name: `Menu picture ${i + 1}`, kb: 55, u: i < 5 ? 3 : 4, share: true, after: 'HTML' })),
    { name: 'Hero image', kb: 180, u: hinted ? 1 : 4, share: true, after: 'HTML', hero: true },
    ...[1, 2, 3, 4].map((i) => ({ name: `Script ${i}`, kb: 60, u: 2, after: 'HTML' })),
    ...Array.from({ length: GRID }, (_, i) => ({ name: `Product ${i + 1}`, kb: 55, u: 4, share: true, after: 'HTML' })),
  ];
}

export function load({ h1 = false, hinted = false } = {}) {
  const all = resources(hinted).map((r) => ({ ...r, left: r.kb, start: null, end: null }));
  const done = new Map();
  let t = (h1 ? 3 : 2) * RTT;
  const ready = (r) => !r.after || (done.has(r.after) && t >= done.get(r.after) + RTT);
  while (all.some((r) => r.end === null) && t < 60000) {
    t += 1;
    const open = all.filter((r) => r.end === null && ready(r));
    const active = h1 ? [...open.filter((r) => r.start !== null), ...open.filter((r) => r.start === null)].slice(0, 6) : open;
    const top = Math.min(...active.map((r) => r.u));
    let use = h1 ? active : active.filter((r) => r.u === top);
    if (!h1 && use.length && !use[0].share) use = use.slice(0, 1);
    for (const r of use) {
      if (r.start === null) r.start = t;
      r.left -= KB_PER_MS / use.length;
      if (r.left <= 0) { r.end = t; done.set(r.name, t); }
    }
  }
  const hero = all.find((r) => r.hero);
  return { all, hero: hero.end, total: Math.max(...all.map((r) => r.end)) };
}

const s = (ms) => `${(ms / 1000).toFixed(1)} s`;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A product page: a closed menu with ${MENU} promo pictures, a hero image, four scripts, and ${GRID} product photos further down. The link carries 5 Mbps with an ${RTT} ms round trip. ${fixed ? 'The hero now says it matters.' : `Over HTTP/2 every request goes out at once, and until the layout is known, the hero is one image among ${MENU + GRID + 1}.`}</p>
    <pre style="margin:8px 0 0;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;">${fixed ? '&lt;img src="hero.avif" fetchpriority="high"&gt;' : '&lt;img src="hero.avif"&gt;'}</pre>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Load the page</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const r = load({ hinted: fixed });
    const old = load({ h1: true });
    const h = 100 / r.all.length;
    const bars = r.all.map((x, i) => `<rect x="${((x.start / r.total) * 100).toFixed(2)}" y="${(i * h + 0.4).toFixed(2)}" width="${(((x.end - x.start) / r.total) * 100).toFixed(2)}" height="${(h - 0.8).toFixed(2)}" style="fill:${x.hero ? (fixed ? OK : BAD) : 'var(--casebook-ink-muted)'};opacity:${x.hero ? 1 : 0.45};"/>`).join('');
    vp.querySelector('[data-out]').innerHTML = `
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Download times for ${r.all.length} files. The hero image finishes at ${s(r.hero)} of ${s(r.total)}" style="display:block;width:100%;height:150px;border:1px solid var(--casebook-border);border-radius:6px;">${bars}</svg>
      <p style="margin:4px 0 0;font-size:12px;color:var(--casebook-ink-muted);">One bar per file, from its first byte to its last. The coloured bar is the hero.</p>
      <p style="margin:6px 0 0;">${fixed
        ? `<strong style="color:${OK};">Hero on screen at ${s(r.hero)}.</strong> Every file is down at ${s(r.total)}: the same bytes, in a better order.`
        : `<strong style="color:${BAD};">Hero on screen at ${s(r.hero)}, as the last file arrives.</strong> It waited for pictures in a closed menu, then shared the link with ${GRID} photos nobody had scrolled to. On HTTP/1.1, where only six files could load at a time, the same hero was there at ${s(old.hero)}.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
