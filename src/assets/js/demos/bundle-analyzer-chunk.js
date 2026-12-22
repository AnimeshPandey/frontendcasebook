import { wireToggleDemo } from './_demo-utils.js';

// Made-up sizes that match the story: 210 KB with one language, 380 KB with 200.
const OTHERS = [
  { name: 'app code', kb: 62, col: 1 },
  { name: 'charts', kb: 58, col: 1 },
  { name: 'react', kb: 45, col: 2 },
  { name: 'lodash', kb: 24, col: 2 },
  { name: 'other', kb: 13, col: 2 },
];
export const MAX = 200;
export const BUDGET = 300;
export const GROWTH = 10;
const BASE = 8;

export function model(languages) {
  const picker = BASE + (languages - 1) * (170 / (MAX - 1));
  const mods = [{ name: 'date picker', kb: picker, col: 0 }, ...OTHERS];
  const total = mods.reduce((sum, m) => sum + m.kb, 0);
  let x = 0;
  const boxes = [0, 1, 2].flatMap((col) => {
    const inCol = mods.filter((m) => m.col === col);
    const colKb = inCol.reduce((sum, m) => sum + m.kb, 0);
    const left = x;
    const w = colKb / total;
    let y = 0;
    x += w;
    return inCol.map((m) => {
      const box = { ...m, x: left, y, w, h: m.kb / colKb };
      y += box.h;
      return box;
    });
  });
  return {
    total,
    picker,
    boxes,
    grew: picker - BASE > GROWTH,
    biggest: picker > OTHERS[0].kb,
    overBudget: total > BUDGET,
  };
}

const SMALL = 'margin:0 0 10px;font-size:13px;line-height:1.55;color:var(--casebook-ink-muted);';
const kb = (n) => `${Math.round(n)} KB`;
const pc = (n) => `${(n * 100).toFixed(2)}%`;

function renderRaw(vp) {
  vp.innerHTML = `<div style="padding:14px 16px;">
    <p style="margin:0 0 4px;font-size:26px;font-weight:700;color:var(--casebook-ink);">main.js: 380 KB</p>
    <p style="${SMALL}">Gzipped. It was 210 KB before the merge.</p>
    <pre tabindex="0" aria-label="The imports in the merge" style="margin:0 0 10px;padding:10px 12px;font-size:12px;line-height:1.6;overflow-x:auto;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface-2);color:var(--casebook-ink);">import './app';
import { DateRangePicker } from 'date-picker-lib';
import { Sparkline } from 'chart-lib';
import { debounce } from 'lodash-es';</pre>
    <p style="${SMALL}margin:0;">Which import added 170 KB? Nothing here tells you.</p>
  </div>`;
}

function renderTreemap(vp) {
  vp.innerHTML = `<div style="padding:14px 16px;">
    <label for="cbk-langs" style="display:flex;justify-content:space-between;gap:10px;font-size:14px;font-weight:700;color:var(--casebook-ink);"><span>Languages packed into the date picker</span><span data-n style="font-variant-numeric:tabular-nums;"></span></label>
    <input id="cbk-langs" type="range" min="1" max="${MAX}" value="${MAX}" style="display:block;width:100%;height:44px;margin:0;accent-color:var(--casebook-accent);">
    <p data-total style="margin:0 0 8px;font-size:14px;color:var(--casebook-ink);font-variant-numeric:tabular-nums;"></p>
    <div data-map aria-hidden="true" style="position:relative;height:clamp(150px,45vw,200px);margin-bottom:12px;"></div>
    <ul data-list aria-label="Modules, biggest first" style="list-style:none;margin:0 0 16px;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(max(118px,calc((100% - 32px) / 3)),1fr));gap:6px 16px;font-size:13px;line-height:1.4;font-variant-numeric:tabular-nums;color:var(--casebook-ink);"></ul>
    <p style="margin:0 0 6px;font-size:14px;font-weight:700;color:var(--casebook-ink);">Who notices?</p>
    <ul data-checks style="list-style:none;margin:0 0 14px;padding:0;font-size:13px;line-height:1.45;color:var(--casebook-ink);"></ul>
    <p style="${SMALL}margin:0;">Sizes are made up to fit the story: 8 KB for the picker with one language, and about 0.85 KB for each one after that. Box area is the gzipped size.</p>
  </div>`;
  const $ = (sel) => vp.querySelector(sel);
  const slider = $('#cbk-langs');

  function update() {
    const n = +slider.value;
    const m = model(n);
    $('[data-n]').textContent = n;
    $('[data-total]').innerHTML = `main.js: <strong>${kb(m.total)}</strong>${n === 1 ? ', as it was before the merge' : `, ${kb(m.total - 210)} more than before`}`;
    $('[data-map]').innerHTML = m.boxes.map((b) => {
      const hot = b.col === 0;
      return `<div style="position:absolute;box-sizing:border-box;left:${pc(b.x)};top:${pc(b.y)};width:${pc(b.w)};height:${pc(b.h)};padding:3px 5px;overflow:hidden;font-size:12px;line-height:1.25;border:1px solid var(--casebook-bg);${hot ? 'background:var(--casebook-critical);color:var(--casebook-bg);font-weight:700;' : 'background:var(--casebook-surface-2);color:var(--casebook-ink);'}">${b.w > 0.18 ? b.name : ''}</div>`;
    }).join('');
    $('[data-list]').innerHTML = [...m.boxes].sort((a, b) => b.kb - a.kb).map((b) => `<li style="display:flex;justify-content:space-between;gap:8px;${b.col === 0 ? 'font-weight:700;' : ''}"><span>${b.name}</span><span>${kb(b.kb)}</span></li>`).join('');
    $('[data-checks]').innerHTML = [
      [m.grew, `A rule that flags any module that grew by ${GROWTH} KB`, `date picker grew ${kb(m.picker - BASE)}`],
      [m.biggest, 'You, looking for the biggest box', m.biggest ? 'the date picker is the biggest' : 'the date picker is not the biggest yet'],
      [m.overBudget, `A ${BUDGET} KB limit on the whole file`, `the file is ${kb(m.total)}`],
    ].map(([hit, who, why]) => `<li style="display:grid;grid-template-columns:64px 1fr;gap:10px;padding:7px 0;border-top:1px solid var(--casebook-border);"><span style="${hit ? 'font-weight:700;' : 'color:var(--casebook-ink-muted);'}">${hit ? 'Notices' : 'Misses'}</span><span>${who}<br><span style="color:var(--casebook-ink-muted);">${why}</span></span></li>`).join('');
    slider.setAttribute('aria-valuetext', `${n} language${n === 1 ? '' : 's'}, main.js is ${kb(m.total)}, ${[m.grew, m.biggest, m.overBudget].filter(Boolean).length} of 3 checks notice`);
  }
  slider.addEventListener('input', update);
  update();
}

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken: renderRaw, renderFixed: renderTreemap });
}
