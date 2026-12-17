import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const RED = '#C42B1C';
const RED_TEXT = 'color-mix(in srgb, #C42B1C 50%, var(--casebook-ink))';
const BTN = 'padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const TILE = 'padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;';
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
      return `<div data-field="${id}" style="padding:${err ? '6px 0 6px 10px' : '6px 0'};${err ? `border-left:4px solid ${RED};` : ''}">
        <label for="vr-${id}" style="font-weight:600;">${label}${optional ? ' <span style="font-weight:400;color:var(--casebook-ink-muted);">(optional)</span>' : ''}</label>
        ${err ? `<p id="vr-${id}-err" data-red style="margin:4px 0 0;color:${RED_TEXT};font-weight:700;">⚠ <span class="vr-sr">Error: </span>${msg}</p>` : ''}
        <input id="vr-${id}" value="${val}" ${err ? `aria-invalid="true" aria-describedby="vr-${id}-err"` : ''} style="${input}border:${err ? `2px solid ${RED}` : '1px solid var(--casebook-border)'};">
      </div>`;
    }
    return `<div data-field="${id}" style="padding:6px 0;">
      <label for="vr-${id}" style="font-weight:600;">${label}${optional ? '' : ` <span data-red style="color:${RED_TEXT};">*</span>`}</label>
      <input id="vr-${id}" value="${val}" style="${input}border:1px solid ${RED}66;">
      <p ${err ? 'data-err' : 'data-red'} style="margin:3px 0 0;font-size:11.5px;color:${RED_TEXT};">${err ? msg : optional ? 'Optional' : 'Required'}</p>
    </div>`;
  };

  const render = () => {
    vp.querySelector('[data-form]').innerHTML = `
      ${!fixed ? `<p data-red style="margin:0 0 8px;padding:6px 10px;border-radius:6px;background:${RED};color:#fff;font-size:12.5px;font-weight:700;">Free delivery ends tonight. Order in the next 3 hours.</p>` : ''}
      ${fixed && bad ? `<div data-summary tabindex="-1" role="alert" style="margin:0 0 8px;padding:8px 10px;border:3px solid ${RED};border-radius:6px;">
        <p style="margin:0 0 4px;font-weight:700;">There is a problem</p>
        <a href="#vr-${bad}" data-red data-jump style="color:${RED_TEXT};font-weight:700;">${FIELDS.find((f) => f[0] === bad)[3][1]}</a></div>` : ''}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:0 14px;">${FIELDS.map(fieldHtml).join('')}</div>`;
    const reds = vp.querySelectorAll('[data-form] [data-red], [data-form] [data-err]').length + (fixed ? 0 : FIELDS.length);
    vp.querySelector('[data-reds]').textContent = reds;
    vp.querySelector('[data-reds]').style.color = reds > 3 ? RED_TEXT : OK;
  };

  vp.innerHTML = `
    <style>.vr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}</style>
    <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
      <button type="button" data-submit style="${BTN}font-weight:600;">Submit the order</button>
      <span style="font-size:12.5px;color:var(--casebook-ink-muted);">Then click, or start typing in, the field with the problem, as fast as you can.</span>
    </div>
    <form data-form novalidate style="margin:10px 0 0;padding:10px 12px;border:1px solid var(--casebook-border);border-radius:10px;font-size:13px;color:var(--casebook-ink);"></form>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin-top:8px;font-size:12px;">
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Red things on screen</div><div data-reds style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Time to find the error</div><div data-time style="font-size:18px;font-weight:700;">-</div></div>
      <div style="${TILE}"><div style="color:var(--casebook-ink-muted);">Wrong guesses</div><div data-miss style="font-size:18px;font-weight:700;">-</div></div>
    </div>
    <p data-status role="status" style="margin:8px 0 0;font-size:12.5px;color:var(--casebook-ink-muted);"></p>`;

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
      $('[data-time]').style.color = s > 2 ? RED_TEXT : OK;
      report();
    } else {
      misses++;
      $('[data-miss]').textContent = misses;
      $('[data-miss]').style.color = RED_TEXT;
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
    $('[data-time]').style.color = '';
    $('[data-miss]').textContent = '0';
    $('[data-miss]').style.color = OK;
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
