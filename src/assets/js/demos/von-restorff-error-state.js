import { wireToggleDemo } from './_demo-utils.js';

const OK = 'var(--casebook-ok)';
const RED_TEXT = 'var(--casebook-critical)';
const FIELDS = [
  ['name', 'Full name', 'Sam Lee', null, false],
  ['email', 'Email', 'sam.lee@example.com', ['sam.lee.example.com', 'Enter an email address with an @, like name@example.com'], false],
  ['phone', 'Phone', '07700 900123', ['07700 9OO123', 'Enter a phone number using digits only'], true],
  ['line1', 'Address line 1', '14 Station Road', null, false],
  ['line2', 'Address line 2', 'Flat 2', null, true],
  ['city', 'Town or city', 'Leeds', ['', 'Enter your town or city'], false],
  ['post', 'Postcode', 'LS1 4DY', ['LS1 4D', 'Enter a full postcode, like LS1 4DY'], false],
  ['country', 'Country', 'United Kingdom', null, false],
];
const CANDIDATES = FIELDS.filter((f) => f[3]).map((f) => f[0]);
const times = {};
let lastBad = null;

let teardown = null;

function setup(vp, mode) {
  teardown?.();
  const ac = new AbortController();
  teardown = () => ac.abort();
  const fixed = mode === 'fixed';
  let bad = null;
  let t0 = 0;
  let misses = 0;
  let found = false;

  const input = 'display:block;box-sizing:border-box;width:100%;margin-top:4px;padding:6px 8px;font:inherit;font-size:16px;border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);';
  const fieldHtml = ([id, label, value, , optional]) => {
    const err = bad === id;
    const msg = err ? FIELDS.find((f) => f[0] === id)[3][1] : '';
    const val = err ? FIELDS.find((f) => f[0] === id)[3][0] : value;
    if (fixed) {
      return `<div class="${err ? 'dk-p-6-0-6-10' : 'dk-p-6-0'}" data-field="${id}" style="${err ? `border-left:4px solid var(--casebook-critical);` : ''};">
        <label for="vr-${id}" style="font-weight:600;">${label}${optional ? ' <span class="dk-fw-400 dk-muted">(optional)</span>' : ''}</label>
        ${err ? `<p class="dk-m-t4 dk-bad dk-fw-700" id="vr-${id}-err" data-red data-no-mark>⚠︎ <span class="vr-sr">Error: </span>${msg}</p>` : ''}
        <input class="dk-block dk-border-box dk-w-full dk-mt-4 dk-p-6-8 dk-font-inherit dk-fs-16 dk-r-6 dk-bg dk-ink" id="vr-${id}" value="${val}" ${err ? `aria-invalid="true" aria-describedby="vr-${id}-err"` : ''} style="border:${err ? `2px solid var(--casebook-critical)` : '1px solid var(--casebook-border)'};">
      </div>`;
    }
    return `<div class="dk-p-6-0" data-field="${id}">
      <label for="vr-${id}" style="font-weight:600;">${label}${optional ? '' : ` <span class="dk-bad" data-red>*</span>`}</label>
      <input class="dk-block dk-border-box dk-w-full dk-mt-4 dk-p-6-8 dk-font-inherit dk-fs-16 dk-r-6 dk-bg dk-ink dk-border-1-solid-color-mix-in-srgb-critical-40pct-transpare" id="vr-${id}" value="${val}">
      <p class="dk-m-3-0-0 dk-fs-11-5 dk-bad" ${err ? 'data-err' : 'data-red'}>${err ? msg : optional ? 'Optional' : 'Required'}</p>
    </div>`;
  };

  const render = () => {
    vp.querySelector('[data-form]').innerHTML = `
      ${!fixed ? `<p class="dk-m-b8 dk-p-6-10 dk-r-6 dk-bg-critical dk-c-on-state dk-fs-12-5 dk-fw-700" data-red>Free delivery ends tonight. Order in the next 3 hours.</p>` : ''}
      ${fixed && bad ? `<div class="dk-m-b8 dk-p-8-10 dk-border-3-solid-critical dk-r-6" data-summary tabindex="-1" role="alert">
        <p class="dk-m-b4 dk-fw-700">There is a problem</p>
        <a class="dk-bad dk-fw-700" href="#vr-${bad}" data-red data-jump>${FIELDS.find((f) => f[0] === bad)[3][1]}</a></div>` : ''}
      <div class="dk-grid dk-cols-repeat-auto-fit-minmax-170-1fr dk-gap-0-14">${FIELDS.map(fieldHtml).join('')}</div>`;
    const reds = vp.querySelectorAll('[data-form] [data-red], [data-form] [data-err]').length + (fixed ? 0 : FIELDS.length);
    vp.querySelector('[data-reds]').textContent = reds;
    vp.querySelector('[data-reds]').style.color = reds > 3 ? RED_TEXT : OK; vp.querySelector('[data-reds]').dataset.mark = reds > 3 ? 'bad' : 'ok';
  };

  vp.innerHTML = `
    <style>.vr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}</style>
    <div class="dk-flex dk-wrap dk-gap-8 dk-items-center">
      <button class="dk-btn" type="button" data-submit>Submit the order</button>
      <span class="dk-fs-12-5 dk-muted">Then click, or start typing in, the field with the problem, as fast as you can.</span>
    </div>
    <form class="dk-m-t10 dk-p-10-12 dk-border dk-r-10 dk-fs-13 dk-ink" data-form novalidate></form>
    <div class="dk-grid dk-cols-120 dk-gap-6 dk-mt-8 dk-fs-12">
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Red things on screen</div><div class="dk-fs-18 dk-fw-700" data-reds>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Time to find the error</div><div class="dk-fs-18 dk-fw-700" data-time>-</div></div>
      <div class="dk-p-6-8 dk-border dk-r-8"><div class="dk-muted">Wrong guesses</div><div class="dk-fs-18 dk-fw-700" data-miss>-</div></div>
    </div>
    <p class="dk-m-t8 dk-fs-12-5 dk-muted" data-status role="status"></p>`;

  const $ = (s) => vp.querySelector(s);
  const report = () => {
    const label = { broken: 'Red everywhere', fixed: 'Red only for the error' };
    const done = Object.keys(times);
    $('[data-status]').textContent = done.length ? `Your times: ${done.map((k) => `${label[k]}, ${times[k]}`).join('; ')}.` : '';
  };

  const hit = (id) => {
    if (!bad || found) return;
    if (id === bad) {
      found = true;
      const s = ((performance.now() - t0) / 1000).toFixed(1);
      times[mode] = `${s} s${misses ? ` and ${misses} wrong` : ''}`;
      $('[data-time]').textContent = `${s} s`;
      $('[data-time]').style.color = s > 2 ? RED_TEXT : OK; $('[data-time]').dataset.mark = s > 2 ? 'bad' : 'ok';
      report();
    } else {
      misses++;
      $('[data-miss]').textContent = misses;
      $('[data-miss]').style.color = RED_TEXT; $('[data-miss]').dataset.mark = 'bad';
    }
  };

  $('[data-submit]').addEventListener('click', () => {
    const pool = CANDIDATES.filter((c) => c !== lastBad);
    bad = pool[Math.floor(Math.random() * pool.length)];
    lastBad = bad;
    misses = 0;
    found = false;
    render();
    $('[data-time]').textContent = '…';
    $('[data-time]').style.color = ''; delete $('[data-time]').dataset.mark;
    $('[data-miss]').textContent = '0';
    $('[data-miss]').style.color = OK; $('[data-miss]').dataset.mark = 'ok';
    t0 = performance.now();
    if (fixed) $('[data-summary]').focus();
  }, { signal: ac.signal });

  $('[data-form]').addEventListener('pointerdown', (e) => {
    const f = e.target.closest('[data-field]');
    if (f) hit(f.dataset.field);
  }, { signal: ac.signal });
  $('[data-form]').addEventListener('click', (e) => {
    const a = e.target.closest('[data-jump]');
    if (!a) return;
    e.preventDefault();
    vp.querySelector(`#vr-${bad}`).focus();
    hit(bad);
  }, { signal: ac.signal });
  $('[data-form]').addEventListener('input', (e) => {
    if (e.target.closest('[data-field]')?.dataset.field === bad) hit(bad);
  }, { signal: ac.signal });

  render();
  report();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
