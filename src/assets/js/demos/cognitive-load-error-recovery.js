import { wireToggleDemo } from './_demo-utils.js';

const FIELDS = [
  { id: 'f-name', type: 'text', label: 'Full name', val: '', short: 'Name is required.', fix: 'Enter your full name, like Priya Shah.' },
  { id: 'f-email', type: 'email', label: 'Email', val: 'priya.example.com', short: 'Invalid email.', fix: 'Enter an email address like name@example.com.' },
  { id: 'f-confirm', type: 'email', label: 'Confirm email', val: 'priya@example.com', short: 'Emails do not match.', fix: 'Type the same email address as above.' },
];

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
  vp.innerHTML = `<form class="dk-p-14-16" novalidate>
    <div class="dk-d-none dk-p-8-12 dk-border-bad dk-r-6 dk-fs-12 dk-mb-12" data-summary role="alert"></div>
    ${FIELDS.map((f) => `<div class="dk-mb-12">
      <label class="dk-block dk-fs-12 dk-muted dk-mb-3" for="${f.id}" style="font-weight:600;">${f.label}</label>
      <input class="dk-w-full dk-border-box dk-p-7-10 dk-border dk-r-6 dk-bg-surface dk-ink dk-font-inherit dk-fs-13" id="${f.id}" type="${f.type}" value="${f.val}" autocomplete="off">
      <p class="dk-fs-12 dk-bad dk-m-3-0-0" id="${f.id}-err" data-no-mark></p>
    </div>`).join('')}
    <button class="dk-btn dk-btn--primary" type="submit">Submit</button>
    <p class="dk-m-t10 dk-fs-13" data-out role="status"></p>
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
        ? `<strong class="dk-ok">Sent.</strong> Fixed in ${secs} s, ${tries} tries in all.`
        : '<strong class="dk-ok">Sent</strong> on the first try.';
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
