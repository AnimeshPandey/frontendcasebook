import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const LAB = '#2F6FDE';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const LAB_LCP = 1.9;
const GROUPS = [['Desktop', 1.7], ['Mid-range phone', 2.6], ['Low-end phone', 3.8]];
const MAX = 8;
const BINS = 32;

function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const p75 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(0.75 * (s.length - 1))]; };
const rate = (v) => (v <= 2.5 ? ['Good', OK] : v <= 4 ? ['Needs improvement', WARN] : ['Poor', BAD]);

function visits(lowShare) {
  const rand = seeded(1000);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  return Array.from({ length: 1000 }, () => {
    const r = rand();
    const g = r < lowShare ? 2 : r < lowShare + (1 - lowShare) * 0.4 ? 0 : 1;
    return { g, lcp: Math.min(MAX - 0.01, GROUPS[g][1] * Math.exp(0.35 * normal())) };
  });
}

function setup(vp, mode) {
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;">
      <button type="button" data-run style="${BTN}font-weight:600;">Run 1,000 visits</button>
      <label style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:13px;color:var(--casebook-ink);">Low-end phones
        <input type="range" data-share min="0" max="60" step="5" value="25" style="width:140px;min-height:32px;">
        <output data-share-out>25%</output>
      </label>
    </div>
    <svg data-chart viewBox="0 0 340 150" role="img" aria-label="Histogram of LCP across visits" style="display:block;width:100%;max-width:520px;margin-top:10px;"></svg>
    <div data-out style="font-size:13px;color:var(--casebook-ink);line-height:1.6;"></div>`;

  const $ = (s) => vp.querySelector(s);
  let ran = false;

  const draw = () => {
    const share = Number($('[data-share]').value) / 100;
    $('[data-share-out]').textContent = `${Math.round(share * 100)}%`;
    const data = visits(share);
    const field = p75(data.map((d) => d.lcp));
    const bins = Array(BINS).fill(0);
    data.forEach((d) => { bins[Math.floor((d.lcp / MAX) * BINS)]++; });
    const top = Math.max(...bins);
    const x = (v) => 10 + (v / MAX) * 320;
    const bw = 320 / BINS;
    const lab = `<line x1="${x(LAB_LCP)}" x2="${x(LAB_LCP)}" y1="6" y2="128" stroke="${LAB}" stroke-width="2"/><text x="${x(LAB_LCP) + 3}" y="14" font-size="11" fill="${LAB}">Lab ${LAB_LCP} s</text>`;
    const fieldLine = mode === 'fixed' ? `<line x1="${x(field)}" x2="${x(field)}" y1="20" y2="128" stroke="currentColor" stroke-width="2" stroke-dasharray="4 3"/><text x="${x(field) + 3}" y="30" font-size="11" fill="currentColor">p75 ${field.toFixed(1)} s</text>` : '';
    $('[data-chart]').innerHTML = `<g style="color:var(--casebook-ink);">
      ${bins.map((n, i) => { const v = (i + 0.5) * (MAX / BINS); return `<rect x="${10 + i * bw + 0.5}" y="${128 - (n / top) * 100}" width="${bw - 1}" height="${(n / top) * 100}" fill="${rate(v)[1]}" opacity="${mode === 'fixed' ? 0.9 : 0.35}"/>`; }).join('')}
      <line x1="10" x2="330" y1="128" y2="128" stroke="currentColor" opacity=".4"/>
      ${[0, 2, 4, 6, 8].map((v) => `<text x="${x(v)}" y="142" font-size="11" text-anchor="middle" fill="currentColor">${v} s</text>`).join('')}
      ${lab}${fieldLine}</g>`;

    if (mode === 'broken') {
      $('[data-out]').innerHTML = `Decision from the lab run: LCP <strong style="color:${OK};">${LAB_LCP} s, Good</strong>. Ship it.<br><span style="color:var(--casebook-ink-muted);">The faded bars are the real visits the decision never looked at.</span>`;
      return;
    }
    const [label, colour] = rate(field);
    const seg = GROUPS.map(([name], g) => {
      const xs = data.filter((d) => d.g === g).map((d) => d.lcp);
      const v = xs.length ? p75(xs) : 0;
      return `<tr style="border-top:1px solid var(--casebook-border);"><td style="padding:3px 8px;">${name}</td><td style="padding:3px 8px;">${xs.length}</td><td style="padding:3px 8px;font-weight:600;color:${rate(v)[1]};">${xs.length ? `${v.toFixed(1)} s` : '-'}</td></tr>`;
    }).join('');
    $('[data-out]').innerHTML = `Field p75 LCP: <strong style="color:${colour};">${field.toFixed(1)} s, ${label}</strong>.
      <table style="border-collapse:collapse;margin-top:6px;font-size:12.5px;"><thead><tr><th scope="col" style="text-align:start;padding:3px 8px;">Segment</th><th scope="col" style="text-align:start;padding:3px 8px;">Visits</th><th scope="col" style="text-align:start;padding:3px 8px;">p75 LCP</th></tr></thead><tbody>${seg}</tbody></table>`;
  };

  $('[data-run]').addEventListener('click', () => { ran = true; draw(); });
  $('[data-share]').addEventListener('input', () => { if (ran) draw(); else $('[data-share-out]').textContent = `${$('[data-share]').value}%`; });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
