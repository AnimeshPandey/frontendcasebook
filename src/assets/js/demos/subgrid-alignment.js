import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const PLANS = [
  ['Starter', '$0', 'For trying it out on your own.', ['1 project', 'Community help']],
  ['Team', '$12 per seat', 'For small teams that share projects and need admin controls.', ['Unlimited projects', 'Admin roles', 'Email support']],
  ['Enterprise with dedicated support', 'Talk to us', 'For organisations with security reviews.', ['SSO and audit log', 'Named support contact']],
];
const PARTS = [['price', 'Prices'], ['desc', 'Descriptions'], ['list', 'Feature lists'], ['cta', 'Buttons']];

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  let ro = null;
  teardown = () => { ac.abort(); ro?.disconnect(); };
  const fixed = mode === 'fixed';
  const max = Math.max(260, Math.min(720, vp.clientWidth || 720));

  vp.innerHTML = `
    <style>
      .cbk-sg :where(h3, p, ul, li) { margin: 0; padding: 0; font: inherit; }
      .cbk-sg .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); column-gap: 10px; row-gap: ${fixed ? 0 : 10}px; }
      .cbk-sg .card { border: 1px solid var(--casebook-border); border-radius: 10px; padding: 10px; overflow-wrap: anywhere; background: var(--casebook-bg); color: var(--casebook-ink); font-size: 13px; line-height: 1.4; }
      .cbk-sg.broken .card { display: flex; flex-direction: column; gap: 8px; }
      .cbk-sg.broken .card [data-part="cta"] { margin-top: auto; }
      .cbk-sg.fixed .card { display: grid; grid-row: span 5; grid-template-rows: subgrid; row-gap: 8px; margin-bottom: 10px; }
      .cbk-sg .card h3 { font-size: 15px; font-weight: 700; }
      .cbk-sg [data-part="price"] { font-size: 18px; font-weight: 700; }
      .cbk-sg [data-part="desc"] { color: var(--casebook-ink-muted); }
      .cbk-sg [data-part="list"] { list-style: none; margin: 0; padding: 0; }
      .cbk-sg [data-part="list"] li { margin: 0; padding: 0; }
      .cbk-sg [data-part="list"] li::before { content: "✓ "; color: ${OK}; }
      .cbk-sg [data-part="cta"] { justify-self: start; align-self: start; padding: 6px 12px; border-radius: 6px; border: 1px solid var(--casebook-accent); background: var(--casebook-accent); color: var(--casebook-accent-contrast); font: inherit; font-size: 13px; cursor: pointer; }
    </style>
    <label class="dk-flex dk-wrap dk-gap-8 dk-items-center dk-fs-13 dk-ink">Container width <input class="dk-flex-1 dk-min-w-120" data-w type="range" min="260" max="${max}" value="${max}"> <output class="dk-min-w-4-5em" data-wout>${max}px</output></label>
    <div class="cbk-sg ${mode} dk-max-w-full dk-mt-10" data-box style="width:${max}px;">
      <div class="cards">
        ${PLANS.map(([t, price, desc, feats]) => `
          <article class="card" aria-label="${t}">
            <h3>${t}</h3>
            <p data-part="price">${price}</p>
            <p data-part="desc">${desc}</p>
            <ul data-part="list">${feats.map((f) => `<li>${f}</li>`).join('')}</ul>
            <button type="button" data-part="cta" aria-label="Choose ${t}">Choose</button>
          </article>`).join('')}
      </div>
    </div>
    <div class="dk-grid dk-cols-130 dk-gap-6 dk-mt-10 dk-fs-12" data-out></div>`;

  const box = vp.querySelector('[data-box]');
  const out = vp.querySelector('[data-out]');
  const measure = () => {
    const cards = [...box.querySelectorAll('.card')];
    const rows = new Map();
    cards.forEach((c) => {
      const key = Math.round(c.getBoundingClientRect().top / 4);
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push(c);
    });
    const shared = [...rows.values()].filter((r) => r.length > 1);
    out.innerHTML = PARTS.map(([part, label]) => {
      let spread = 0;
      shared.forEach((r) => {
        const tops = r.map((c) => c.querySelector(`[data-part="${part}"]`).getBoundingClientRect().top);
        spread = Math.max(spread, Math.max(...tops) - Math.min(...tops));
      });
      const off = Math.round(spread);
      const text = !shared.length ? 'One card per row' : off ? `Off by ${off}px` : 'Line up';
      return `<div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">${label}</div><div class="dk-fs-15 dk-fw-700" style="color:${!shared.length ? 'var(--casebook-ink)' : off ? BAD : OK};"${!shared.length ? '' : ` data-mark="${off ? 'bad' : 'ok'}"`}>${text}</div></div>`;
    }).join('');
  };

  vp.querySelector('[data-w]').addEventListener('input', (e) => {
    box.style.width = `${e.target.value}px`;
    vp.querySelector('[data-wout]').textContent = `${e.target.value}px`;
  }, { signal: ac.signal });
  ro = new ResizeObserver(measure);
  ro.observe(box);
  measure();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
