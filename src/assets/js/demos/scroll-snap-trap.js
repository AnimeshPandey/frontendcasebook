import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const BAD = 'var(--casebook-critical)';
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
  const section = (title, inner) => `<section class="dk-border-box dk-min-h-100pct dk-p-12-14 dk-border-b" data-sec style="${fixed ? 'scroll-snap-align:start;' : ''};"><h3 class="dk-m-b8 dk-fs-14" style="${fixed ? '':'scroll-snap-align:start;'};">${title}</h3>${inner}</section>`;

  vp.innerHTML = `
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center">
      <button class="dk-btn" type="button" data-check>Try to stop on every line</button>
    </div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;"><code>scroll-snap-type: y ${fixed ? 'proximity' : 'mandatory'}</code>, <code>scroll-snap-align: start</code> on ${fixed ? 'each section' : 'each heading'}</p>
    <div data-box tabindex="0" role="region" aria-label="Plan details" style="position:relative;height:240px;margin-top:8px;overflow-y:auto;scroll-behavior:auto;overscroll-behavior:contain;scroll-snap-type:y ${fixed ? 'proximity' : 'mandatory'};border:1px solid var(--casebook-border);border-radius:10px;background:var(--casebook-bg);font-size:12.5px;line-height:1.5;color:var(--casebook-ink);">
      ${section('Overview', '<p class="dk-m-0">Pro plan, $18 a month per person. Everything in Starter, plus shared projects and admin controls.</p>')}
      ${section('Terms', `<ol class="dk-m-0 dk-p-0-0-0-20" data-terms>${TERMS.map((t, i) => `<li class="dk-m-0 dk-p-6-0 dk-border-t" data-line="${i}" style="${i === FEE ? 'font-weight:700;' : ''};">${t}</li>`).join('')}</ol>`)}
      ${section('Support', '<p class="dk-m-0">Chat and email, weekdays 8:00 to 20:00 in your time zone.</p>')}
    </div>
    <div class="dk-grid dk-cols-130 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Terms lines you can stop on</div><div class="dk-fs-18 dk-fw-700" data-reach>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Early-exit fee readable</div><div class="dk-fs-18 dk-fw-700" data-fee>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Places scrolling can rest</div><div class="dk-fs-18 dk-fw-700" data-rest>-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);">Scroll the panel yourself, or let the demo try every position.</p>`;

  const $ = (s) => vp.querySelector(s);
  const box = $('[data-box]');
  const lines = [...vp.querySelectorAll('[data-line]')];
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  $('[data-check]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    lines.forEach((l) => { l.style.color = ''; delete l.dataset.mark; l.style.background = ''; });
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
    lines.forEach((l, i) => { if (!seen.has(i)) { l.style.color = BAD; l.dataset.mark = 'bad'; l.style.background = 'rgba(204,75,60,.08)'; } });
    const feeOk = seen.has(FEE);
    $('[data-reach]').textContent = `${seen.size} of ${lines.length}`;
    $('[data-reach]').style.color = seen.size === lines.length ? OK : BAD; $('[data-reach]').dataset.mark = seen.size === lines.length ? 'ok' : 'bad';
    $('[data-fee]').textContent = feeOk ? 'Yes' : 'No';
    $('[data-fee]').style.color = feeOk ? OK : BAD; $('[data-fee]').dataset.mark = feeOk ? 'ok' : 'bad';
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
