import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
const mark = (c) => ({ [OK]: ' data-mark="ok"', [BAD]: ' data-mark="bad"' })[c] || '';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TAPS = 200;
const SPREAD = 7;
const CSS = `
.ttd-row{position:relative;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);font-size:13px;color:var(--casebook-ink);}
.ttd-broken .ttd-row{height:32px;}
.ttd-fixed .ttd-row{height:44px;}
.ttd-icons{display:flex;}
.ttd-broken .ttd-icons{gap:4px;}
.ttd-fixed .ttd-icons{gap:0;}
.ttd-btn{position:relative;width:16px;height:16px;padding:0;border:0;background:none;color:var(--casebook-ink);cursor:pointer;}
.ttd-btn svg{display:block;width:16px;height:16px;}
.ttd-fixed .ttd-btn{width:44px;height:44px;display:grid;place-items:center;}
.ttd-fixed .ttd-btn::before{content:"";position:absolute;inset:0;}
.ttd-show.ttd-broken .ttd-btn{outline:1px dashed var(--casebook-ink-muted);}
.ttd-show.ttd-fixed .ttd-btn::before{outline:1px dashed var(--casebook-ink-muted);background:color-mix(in srgb,var(--casebook-ink) 8%,transparent);}
.ttd-dot{position:absolute;width:5px;height:5px;margin:-2.5px 0 0 -2.5px;border-radius:50%;pointer-events:none;}`;

const PENCIL = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 2l3 3-8 8H3v-3z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const BIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 4h10M6 4V2h4v2M4 4l1 10h6l1-10" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function setup(vp, mode) {
  vp.innerHTML = `<style>${CSS}</style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-run style="${BTN}font-weight:600;">Simulate ${TAPS} thumb taps</button>
      <label style="display:flex;gap:6px;align-items:center;font-size:13px;color:var(--casebook-ink);min-height:40px;"><input type="checkbox" data-show style="width:18px;height:18px;"> Show hit areas</label>
    </div>
    <div data-wrap class="ttd-${mode}" style="margin-top:28px;padding:24px 12px;">
      <div class="ttd-row" data-row>
        <span>INV-1042 · Northwind · $1,240</span>
        <span class="ttd-icons">
          <button type="button" class="ttd-btn" data-edit aria-label="Edit invoice INV-1042">${PENCIL}</button>
          <button type="button" class="ttd-btn" data-del aria-label="Delete invoice INV-1042">${BIN}</button>
        </span>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:6px;margin-top:4px;font-size:12px;">
      ${[['edit', 'Hit Edit', OK], ['del', 'Hit Delete', BAD], ['miss', 'Hit nothing', 'var(--casebook-ink-muted)']].map(([k, l, c]) => `<div style="padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;"><div style="color:var(--casebook-ink-muted);">${l}</div><div data-n="${k}" style="font-size:16px;font-weight:700;color:${c};"${mark(c)}>-</div></div>`).join('')}
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

  const $ = (s) => vp.querySelector(s);
  const wrap = $('[data-wrap]');
  const row = $('[data-row]');
  $('[data-show]').addEventListener('change', (e) => wrap.classList.toggle('ttd-show', e.target.checked));
  vp.querySelectorAll('.ttd-btn').forEach((b) => b.addEventListener('click', () => {
    $('[data-status]').textContent = b.hasAttribute('data-del') ? 'You tapped Delete.' : 'You tapped Edit.';
  }));

  $('[data-run]').addEventListener('click', () => {
    row.scrollIntoView({ block: 'nearest' });
    wrap.querySelectorAll('.ttd-dot').forEach((d) => d.remove());
    const aim = $('[data-edit]').getBoundingClientRect();
    const box = wrap.getBoundingClientRect();
    const cx = aim.left + aim.width / 2;
    const cy = aim.top + aim.height / 2;
    const rand = seeded(44);
    const n = { edit: 0, del: 0, miss: 0 };
    const dots = [];
    for (let i = 0; i < TAPS; i++) {
      const r = Math.sqrt(-2 * Math.log(1 - rand())) * SPREAD;
      const a = 2 * Math.PI * rand();
      const x = cx + r * Math.cos(a);
      const y = cy + r * Math.sin(a);
      const el = document.elementFromPoint(x, y);
      const k = el?.closest('[data-edit]') ? 'edit' : el?.closest('[data-del]') ? 'del' : 'miss';
      n[k]++;
      dots.push(`<span class="ttd-dot" style="left:${x - box.left}px;top:${y - box.top}px;background:${k === 'edit' ? OK : k === 'del' ? BAD : 'var(--casebook-ink-muted)'};"></span>`);
    }
    wrap.style.position = 'relative';
    wrap.insertAdjacentHTML('beforeend', dots.join(''));
    Object.entries(n).forEach(([k, v]) => { $(`[data-n="${k}"]`).textContent = String(v); });
    $('[data-status]').textContent = n.del
      ? `${n.del} of ${TAPS} taps aimed at Edit landed on Delete.`
      : `None of the ${TAPS} taps aimed at Edit landed on Delete.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
