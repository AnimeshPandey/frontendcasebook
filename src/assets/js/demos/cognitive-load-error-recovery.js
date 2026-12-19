import { wireToggleDemo } from './_demo-utils.js';

const FIELDS = [
  { id: 'f-name', type: 'text', label: 'Full name', val: '', short: 'Name is required.', fix: 'Enter your full name, like Priya Shah.' },
  { id: 'f-email', type: 'email', label: 'Email', val: 'priya.example.com', short: 'Invalid email.', fix: 'Enter an email address like name@example.com.' },
  { id: 'f-confirm', type: 'email', label: 'Confirm email', val: 'priya@example.com', short: 'Emails do not match.', fix: 'Type the same email address as above.' },
];
const BTN = 'min-height:40px;padding:8px 18px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;';

function problems(vp) {
  const v = (id) => vp.querySelector('#' + id).value.trim();
  const out = new Set();
  if (!v('f-name')) out.add('f-name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('f-email'))) out.add('f-email');
  if (v('f-confirm') !== v('f-email')) out.add('f-confirm');
  return out;
}

function setup(vp, mode) {
  const inline = mode === 'fixed';
  vp.innerHTML = `<form novalidate style="padding:14px 16px;">
    <div data-summary role="alert" style="display:none;padding:8px 12px;border:1px solid var(--casebook-critical);border-radius:6px;font-size:12px;margin-bottom:12px;"></div>
    ${FIELDS.map((f) => `<div style="margin-bottom:12px;">
      <label for="${f.id}" style="display:block;font-size:12px;font-weight:600;color:var(--casebook-ink-muted);margin-bottom:3px;">${f.label}</label>
      <input id="${f.id}" type="${f.type}" value="${f.val}" autocomplete="off" style="width:100%;box-sizing:border-box;padding:7px 10px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface);color:var(--casebook-ink);font:inherit;font-size:13px;">
      <p id="${f.id}-err" style="font-size:12px;color:var(--casebook-critical);margin:3px 0 0;"></p>
    </div>`).join('')}
    <button type="submit" style="${BTN}">Submit</button>
    <p data-out role="status" style="margin:10px 0 0;font-size:13px;"></p>
  </form>`;

  const summary = vp.querySelector('[data-summary]');
  const out = vp.querySelector('[data-out]');
  let started = 0;
  let tries = 0;
  let shown = false;

  const mark = (bad) => FIELDS.forEach((f) => {
    const inp = vp.querySelector('#' + f.id);
    const err = vp.querySelector('#' + f.id + '-err');
    const on = bad.has(f.id);
    err.textContent = on ? '⚠︎ ' + f.fix : '';
    inp.style.borderColor = on ? 'var(--casebook-critical)' : 'var(--casebook-border)';
    if (on) { inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', f.id + '-err'); }
    else { inp.removeAttribute('aria-invalid'); inp.removeAttribute('aria-describedby'); }
  });

  if (inline) vp.querySelector('form').addEventListener('input', () => { if (shown) mark(problems(vp)); });

  vp.querySelector('form').addEventListener('submit', (e) => {
    e.preventDefault();
    tries++;
    const bad = problems(vp);
    if (!bad.size) {
      summary.style.display = 'none';
      if (inline) mark(bad);
      const secs = started ? ((performance.now() - started) / 1000).toFixed(1) : '0.0';
      out.innerHTML = started
        ? `<strong style="color:var(--casebook-ok);">Sent.</strong> Fixed in ${secs} s, ${tries} tries in all.`
        : '<strong style="color:var(--casebook-ok);">Sent</strong> on the first try.';
      started = 0;
      tries = 0;
      return;
    }
    if (!started) started = performance.now();
    out.textContent = '';
    if (inline) {
      shown = true;
      mark(bad);
      vp.querySelector('#' + [...bad][0]).focus();
    } else {
      summary.style.display = 'block';
      summary.textContent = 'Error: ' + FIELDS.filter((f) => bad.has(f.id)).map((f) => f.short).join(' ');
    }
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
