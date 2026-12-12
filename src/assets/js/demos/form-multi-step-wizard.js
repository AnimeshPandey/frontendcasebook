import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const STEPS = [
  { id: 'details', label: 'Details', fields: [['name', 'Full name', 'Dana Reyes'], ['email', 'Email', 'dana@example.com']] },
  { id: 'address', label: 'Address', fields: [['street', 'Street', '12 Mill Lane'], ['postcode', 'Postcode', 'LS1 4AB']] },
  { id: 'review', label: 'Review', fields: [] },
];
const MACHINE = {
  details: { NEXT: 'address' },
  address: { NEXT: 'review', BACK: 'details' },
  review: { BACK: 'address', SUBMIT: 'done' },
};
const INPUT = 'display:block;width:100%;box-sizing:border-box;min-height:36px;margin-top:2px;padding:4px 8px;font:inherit;font-size:13px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-bg);color:var(--casebook-ink);';
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let step = 'details';
  let answers = { name: '', email: '', street: '', postcode: '' };
  let history = ['/pricing', '/signup'];
  const visited = new Set(['details']);
  let left = false;

  vp.innerHTML = `
    <div style="display:flex;gap:6px;align-items:center;padding:6px 8px;border:1px solid var(--casebook-border);border-radius:8px;font-size:12px;">
      <button type="button" data-back aria-label="Browser back" style="${BTN}min-height:32px;padding:2px 10px;">← Back</button>
      <code data-url style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></code>
    </div>
    <div data-app style="margin-top:8px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;"></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const out = $('[data-out]');
  const valid = (id) => STEPS.find((s) => s.id === id).fields.every(([k]) => answers[k].trim());
  const missing = () => Object.values(answers).filter((v) => !v.trim()).length;

  const go = (to, push = true) => {
    step = to;
    visited.add(to);
    if (fixed && push) history.push(`/signup?step=${to}`);
    draw();
  };

  const draw = () => {
    $('[data-url]').textContent = history[history.length - 1];
    if (left) { $('[data-app]').innerHTML = '<p style="margin:0;font-size:13px;">Pricing page. Plans from £9 a month.</p>'; return; }
    if (step === 'done') { $('[data-app]').innerHTML = `<p style="margin:0;font-size:13px;">Account created for ${esc(answers.name || '(no name)')}.</p>`; return; }
    const cur = STEPS.find((s) => s.id === step);
    const tabs = STEPS.map((s, i) => {
      const can = !fixed || visited.has(s.id);
      return `<button type="button" data-tab="${s.id}" ${can ? '' : 'disabled'} aria-current="${s.id === step ? 'step' : 'false'}" style="${BTN}min-height:32px;padding:2px 8px;${s.id === step ? 'font-weight:700;border-color:currentColor;' : ''}${can ? '' : 'opacity:.45;cursor:not-allowed;'}">${i + 1}. ${s.label}</button>`;
    }).join('');
    const body = cur.fields.length
      ? cur.fields.map(([k, label, ph]) => `<label style="display:block;margin-top:6px;font-size:12px;">${label}<input data-f="${k}" value="${esc(answers[k])}" placeholder="${ph}" style="${INPUT}"></label>`).join('')
      : `<dl style="margin:6px 0 0;font-size:13px;display:grid;grid-template-columns:auto 1fr;gap:2px 10px;">${Object.entries(answers).map(([k, v]) => `<dt>${k}</dt><dd style="margin:0;color:${v ? 'inherit' : BAD};">${v ? esc(v) : 'missing'}</dd>`).join('')}</dl>`;
    $('[data-app]').innerHTML = `<div role="group" aria-label="Steps" style="display:flex;gap:4px;flex-wrap:wrap;">${tabs}</div>${body}
      <div style="display:flex;gap:6px;margin-top:10px;">
        ${step !== 'details' ? `<button type="button" data-prev style="${BTN}">Previous</button>` : ''}
        <button type="button" data-next style="${BTN}font-weight:600;">${step === 'review' ? 'Create account' : 'Next'}</button>
        ${cur.fields.length ? `<button type="button" data-fill style="${BTN}">Fill sample</button>` : ''}
      </div>`;
    vp.querySelectorAll('[data-f]').forEach((el) => el.addEventListener('input', () => { answers[el.dataset.f] = el.value; }));
    $('[data-fill]')?.addEventListener('click', () => { cur.fields.forEach(([k, , ph]) => { answers[k] = ph; }); draw(); });
    $('[data-prev]')?.addEventListener('click', () => go(fixed ? MACHINE[step].BACK : STEPS[STEPS.findIndex((s) => s.id === step) - 1].id));
    vp.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
    $('[data-next]').addEventListener('click', () => {
      const event = step === 'review' ? 'SUBMIT' : 'NEXT';
      if (!fixed) {
        if (event === 'SUBMIT') { out.innerHTML = missing() ? `<strong style="color:${BAD};">Submitted with ${missing()} empty required ${missing() === 1 ? 'field' : 'fields'}.</strong> The step tabs let you skip ahead.` : 'Submitted.'; go('done'); return; }
        go(STEPS[STEPS.findIndex((s) => s.id === step) + 1].id);
        return;
      }
      if (!valid(step)) { out.innerHTML = `<strong style="color:${BAD};">Can't go on:</strong> fill in this step first. The machine only takes ${event} from "${step}" when the step is valid.`; return; }
      if (event === 'SUBMIT' && missing()) { out.innerHTML = `<strong style="color:${BAD};">${missing()} fields missing.</strong>`; return; }
      out.innerHTML = `${step} + ${event} → ${MACHINE[step][event]}`;
      go(MACHINE[step][event]);
    });
  };

  $('[data-back]').addEventListener('click', () => {
    if (history.length < 2) return;
    history.pop();
    const url = history[history.length - 1];
    if (url === '/pricing') {
      left = true;
      const lost = Object.values(answers).filter((v) => v.trim()).length;
      out.innerHTML = fixed ? 'Back to the pricing page. Answers are kept in sessionStorage until the account is created.' : `<strong style="color:${BAD};">You left the sign-up page.</strong> The step lived in component state, so Back skipped every step. ${lost} ${lost === 1 ? 'answer' : 'answers'} lost.`;
      if (!fixed) answers = { name: '', email: '', street: '', postcode: '' };
    } else {
      left = false;
      step = new URLSearchParams(url.split('?')[1] || '').get('step') || 'details';
      out.innerHTML = `<strong style="color:${OK};">Back went to the previous step</strong>, "${step}", with every answer kept.`;
    }
    draw();
  });
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
