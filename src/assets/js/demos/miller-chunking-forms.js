import { wireToggleDemo } from './_demo-utils.js';

const STEPS = [
  { legend: 'About you',          fields: ['Full name', 'Work email', 'Job title'] },
  { legend: 'About your company', fields: ['Company name', 'Company size', 'Industry', 'Country'] },
  { legend: 'Getting started',    fields: ['Use case', 'Team size', 'Referral code'] },
];
const NOTE = 'font-size:11px;color:var(--casebook-ink-faint);margin:0 0 12px;';
const BTN = 'padding:8px 16px;min-height:44px;border-radius:6px;font-size:13px;cursor:pointer;';

const field = (label, value = '') => `<label style="display:block;margin-bottom:10px;font-size:12px;color:var(--casebook-ink-muted);">${label}
  <input name="${label}" autocomplete="off" style="display:block;width:100%;box-sizing:border-box;margin-top:3px;padding:9px 10px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface);color:var(--casebook-ink);font-size:16px;" value="${value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">
</label>`;

export function initDemo(root) {
  const answers = {};

  function renderBroken(vp) {
    const all = STEPS.flatMap((s) => s.fields);
    vp.innerHTML = `<div style="padding:14px 16px;"><p style="${NOTE}">One page: all ${all.length} fields at once</p>${all.map((l) => field(l)).join('')}</div>`;
  }

  function renderFixed(vp) {
    let at = 0;
    function draw(moved) {
      const { legend, fields } = STEPS[at];
      const last = at === STEPS.length - 1;
      vp.innerHTML = `<form novalidate style="padding:14px 16px;">
<fieldset style="border:0;padding:0;margin:0;min-width:0;">
  <legend tabindex="-1" style="padding:0;margin-bottom:12px;font-size:14px;font-weight:700;color:var(--casebook-ink);">Step ${at + 1} of ${STEPS.length}: ${legend}</legend>
  ${fields.map((l) => field(l, answers[l])).join('')}
</fieldset>
<p role="alert" style="margin:0 0 10px;min-height:1.4em;font-size:12px;color:var(--casebook-ink);"></p>
<div style="display:flex;gap:8px;">
  ${at ? `<button type="button" data-back style="${BTN}background:var(--casebook-surface-2);border:1px solid var(--casebook-border);color:var(--casebook-ink);">Back</button>` : ''}
  <button type="submit" style="${BTN}background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;">${last ? 'Finish' : 'Continue'}</button>
</div></form>`;
      const form = vp.querySelector('form');
      const inputs = [...form.querySelectorAll('input')];
      const save = () => inputs.forEach((i) => { answers[i.name] = i.value; });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        save();
        const empty = inputs.find((i) => !i.value.trim());
        inputs.forEach((i) => i.toggleAttribute('aria-invalid', i === empty));
        const msg = form.querySelector('[role="alert"]');
        if (empty) { msg.textContent = `Fill in "${empty.name}" to go on.`; empty.setAttribute('aria-invalid', 'true'); empty.focus(); }
        else if (last) msg.textContent = 'Done. Nothing was sent: this is only a demo.';
        else { at += 1; draw(true); }
      });
      form.querySelector('[data-back]')?.addEventListener('click', () => { save(); at -= 1; draw(true); });
      if (moved) form.querySelector('legend').focus();
    }
    draw(false);
  }

  wireToggleDemo(root, { renderBroken, renderFixed });
}
