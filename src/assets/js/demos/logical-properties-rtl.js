import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:44px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STEP = 240;
const CSS = '.lpr-arrow{display:inline-block;}[dir=rtl] .lpr-arrow{transform:scaleX(-1);}';

function setup(vp, mode) {
  vp.innerHTML = `<style>${CSS}</style>
    <div role="radiogroup" aria-label="Page direction" style="display:flex;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--casebook-ink);">
      <label style="display:flex;gap:6px;align-items:center;min-height:40px;"><input type="radio" name="lpr-dir" value="ltr" checked style="width:18px;height:18px;"> Left to right</label>
      <label style="display:flex;gap:6px;align-items:center;min-height:40px;"><input type="radio" name="lpr-dir" value="rtl" style="width:18px;height:18px;"> Right to left</label>
    </div>
    <div data-frame dir="ltr" style="display:flex;align-items:center;gap:6px;margin-top:8px;">
      <button type="button" data-prev aria-label="Previous" style="${BTN}"><span class="lpr-arrow" aria-hidden="true">←</span></button>
      <div data-row role="group" tabindex="0" aria-label="Scrolling row" style="display:flex;gap:8px;overflow-x:auto;flex:1;padding:4px 0;border-radius:8px;"></div>
      <button type="button" data-next aria-label="Next" style="${BTN}"><span class="lpr-arrow" aria-hidden="true">→</span></button>
    </div>
    <p data-read style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink);font-variant-numeric:tabular-nums;"></p>
    <p data-status role="status" style="margin:4px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Press Next.</p>`;

  const $ = (s) => vp.querySelector(s);
  const frame = $('[data-frame]');
  const row = $('[data-row]');

  const fill = () => {
    const rtl = frame.dir === 'rtl';
    row.innerHTML = Array.from({ length: 9 }, (_, i) => `<div style="flex:0 0 120px;height:84px;padding:8px;box-sizing:border-box;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;color:var(--casebook-ink);background:var(--casebook-bg);">${rtl ? `منتج ${i + 1}` : `Product ${i + 1}`}</div>`).join('');
    row.scrollLeft = 0;
  };
  const read = () => { $('[data-read]').textContent = `scrollLeft: ${Math.round(row.scrollLeft)} · direction: ${frame.dir}`; };

  const go = (forward) => {
    const before = row.scrollLeft;
    if (mode === 'broken') {
      row.scrollLeft += forward ? STEP : -STEP;
    } else {
      const sign = getComputedStyle(row).direction === 'rtl' ? -1 : 1;
      row.scrollBy({ left: (forward ? 1 : -1) * sign * STEP });
    }
    const moved = Math.abs(row.scrollLeft) - Math.abs(before);
    const good = forward ? moved > 0 : moved < 0;
    const out = $('[data-status]');
    out.textContent = good
      ? `${forward ? 'Next' : 'Previous'} moved ${Math.abs(Math.round(moved))} px ${forward ? 'forward' : 'back'}.`
      : `${forward ? 'Next' : 'Previous'} ${moved === 0 ? 'did nothing' : 'moved the wrong way'}.`;
    out.style.color = good ? OK : BAD;
    read();
  };

  vp.querySelectorAll('input[name="lpr-dir"]').forEach((r) => r.addEventListener('change', () => {
    frame.dir = r.value;
    fill();
    read();
    $('[data-status]').textContent = 'Press Next.';
    $('[data-status]').style.color = '';
  }));
  $('[data-next]').addEventListener('click', () => go(true));
  $('[data-prev]').addEventListener('click', () => go(false));
  row.addEventListener('scroll', read, { passive: true });
  fill();
  read();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
