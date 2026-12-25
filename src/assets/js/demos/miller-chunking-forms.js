import { wireToggleDemo } from './_demo-utils.js';

const STEPS = [
  { legend: 'About you',          fields: ['Full name', 'Work email', 'Job title'] },
  { legend: 'About your company', fields: ['Company name', 'Company size', 'Industry', 'Country'] },
  { legend: 'Getting started',    fields: ['Use case', 'Team size', 'Referral code'] },
];

const field = (label, value = '') => `<label class="dk-block dk-mb-10 dk-fs-12 dk-muted">${label}
  <input class="dk-block dk-w-full dk-border-box dk-mt-3 dk-p-9-10 dk-border dk-r-6 dk-bg-surface dk-ink dk-fs-16" name="${label}" autocomplete="off" value="${value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">
</label>`;

export function initDemo(root) {
  const answers = {};

  function renderBroken(vp) {
    const all = STEPS.flatMap((s) => s.fields);
    vp.innerHTML = `<div class="dk-p-14-16"><p class="dk-fs-11 dk-faint dk-m-b12">One page: all ${all.length} fields at once</p>${all.map((l) => field(l)).join('')}</div>`;
  }

  function renderFixed(vp) {
    let at = 0;
    function draw(moved) {
      const { legend, fields } = STEPS[at];
      const last = at === STEPS.length - 1;
      vp.innerHTML = `<form class="dk-p-14-16" novalidate>
<fieldset class="dk-border-0 dk-p-0 dk-m-0 dk-min-w-0">
  <legend class="dk-p-0 dk-mb-12 dk-fs-14 dk-fw-700 dk-ink" tabindex="-1">Step ${at + 1} of ${STEPS.length}: ${legend}</legend>
  ${fields.map((l) => field(l, answers[l])).join('')}
</fieldset>
<p class="dk-m-b10 dk-min-h-1-4em dk-fs-12 dk-ink" role="alert"></p>
<div class="dk-flex dk-gap-8">
  ${at ? `<button class="dk-btn" type="button" data-back>Back</button>` : ''}
  <button class="dk-btn dk-btn--primary" type="submit">${last ? 'Finish' : 'Continue'}</button>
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
