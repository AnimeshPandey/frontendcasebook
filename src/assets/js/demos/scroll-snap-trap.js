import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
const TERMS = [
  'Your plan renews every month on the day you signed up.',
  'You can change plans at any time. The difference is prorated.',
  'Prices include tax where your country requires it.',
  'We email you 7 days before any price change.',
  'Paused plans keep your data for 90 days.',
  'Unused credits expire when the plan ends.',
  'Refunds go back to the original payment method within 10 days.',
  'Cancelling in the first 30 days costs a $49 early-exit fee.',
  'Team seats are billed from the day they are added.',
  'Invoices are available under Settings, then Billing.',
];
const FEE = 7;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  const section = (title, inner) => `<section data-sec style="box-sizing:border-box;min-height:100%;padding:12px 14px;border-bottom:1px solid var(--casebook-border);${fixed ? 'scroll-snap-align:start;' : ''}"><h4 style="margin:0 0 8px;font-size:14px;${fixed ? '' : 'scroll-snap-align:start;'}">${title}</h4>${inner}</section>`;

  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-check style="${BTN}font-weight:600;">Try to stop on every line</button>
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;"><code>scroll-snap-type: y ${fixed ? 'proximity' : 'mandatory'}</code>, <code>scroll-snap-align: start</code> on ${fixed ? 'each section' : 'each heading'}</p>
    <div data-box tabindex="0" role="region" aria-label="Plan details" style="position:relative;height:240px;margin-top:8px;overflow-y:auto;scroll-behavior:auto;overscroll-behavior:contain;scroll-snap-type:y ${fixed ? 'proximity' : 'mandatory'};border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:12.5px;line-height:1.5;color:var(--casebook-ink);">
      ${section('Overview', '<p style="margin:0;">Pro plan, $18 a month per person. Everything in Starter, plus shared projects and admin controls.</p>')}
      ${section('Terms', `<ol data-terms style="margin:0;padding:0 0 0 20px;">${TERMS.map((t, i) => `<li data-line="${i}" style="margin:0;padding:6px 0;border-top:1px solid var(--casebook-border);${i === FEE ? 'font-weight:700;' : ''}">${t}</li>`).join('')}</ol>`)}
      ${section('Support', '<p style="margin:0;">Chat and email, weekdays 8:00 to 20:00 in your time zone.</p>')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Terms lines you can stop on</div><div data-reach style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Early-exit fee readable</div><div data-fee style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Places scrolling can rest</div><div data-rest style="font-size:18px;font-weight:700;">-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Scroll the panel yourself, or let the demo try every position.</p>`;

  const $ = (s) => vp.querySelector(s);
  const box = $('[data-box]');
  const lines = [...vp.querySelectorAll('[data-line]')];
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  $('[data-check]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    lines.forEach((l) => { l.style.color = ''; l.style.background = ''; });
    $('[data-status]').textContent = 'Scrolling to every position and recording where it comes to rest…';
    const seen = new Set();
    const rests = new Set();
    const max = box.scrollHeight - box.clientHeight;
    for (let top = 0; top <= max + 10; top += 12) {
      if (ac.signal.aborted) return;
      box.scrollTop = Math.min(top, max);
      await frame();
      const rest = box.scrollTop;
      rests.add(Math.round(rest));
      lines.forEach((l, i) => {
        if (l.offsetTop >= rest - 1 && l.offsetTop + l.offsetHeight <= rest + box.clientHeight + 1) seen.add(i);
      });
    }
    if (ac.signal.aborted) return;
    box.scrollTop = 0;
    lines.forEach((l, i) => { if (!seen.has(i)) { l.style.color = BAD; l.style.background = 'rgba(204,75,60,.08)'; } });
    const feeOk = seen.has(FEE);
    $('[data-reach]').textContent = `${seen.size} of ${lines.length}`;
    $('[data-reach]').style.color = seen.size === lines.length ? OK : BAD;
    $('[data-fee]').textContent = feeOk ? 'Yes' : 'No';
    $('[data-fee]').style.color = feeOk ? OK : BAD;
    $('[data-rest]').textContent = rests.size > 12 ? 'Anywhere' : `${rests.size} positions`;
    $('[data-status]').textContent = seen.size === lines.length
      ? 'Every line can be read. Snapping still helps near section starts.'
      : `${lines.length - seen.size} lines, marked in red, are never fully on screen. Scrolling always lands on a heading.`;
    btn.disabled = false;
  }, { signal: ac.signal });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
