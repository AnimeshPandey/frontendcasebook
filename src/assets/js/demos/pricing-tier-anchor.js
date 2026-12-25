import { wireToggleDemo } from './_demo-utils.js';
const SEATS = 8;
const PLANS = [
  { id: 'starter', name: 'Starter', yearly: (n) => n * 10 * 12, sso: false, label: '$10 per user / month, billed monthly', perks: ['Unlimited projects', 'Email support', '10 GB storage', 'Guest access'] },
  { id: 'team', name: 'Team', yearly: (n) => n * 96, sso: true, label: '$96 per user / year', perks: ['Everything in Starter', 'Priority support', 'Audit log', '100 GB storage', 'Okta and Google sign-in'] },
  { id: 'business', name: 'Business', yearly: () => 1800, sso: true, label: '$1,800 / year for up to 10 users', perks: ['SSO (SAML)', 'Dedicated manager', 'Unlimited storage', 'Everything in Team'] },
];
const ROWS = [['Single sign-on (SSO)', (p) => p.sso], ['Audit log', (p) => p.id !== 'starter'], ['Priority support', (p) => p.id !== 'starter'], ['Storage', (p) => ({ starter: '10 GB', team: '100 GB', business: 'Unlimited' }[p.id])]];
const best = PLANS.filter((p) => p.sso).sort((a, b) => a.yearly(SEATS) - b.yearly(SEATS))[0];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  const cell = (v) => (v === true ? '✓' : v === false ? '✕' : v);
  vp.innerHTML = `
    <p class="dk-m-0 dk-fs-13"><strong>Your task:</strong> your team of ${SEATS} needs single sign-on. Pick the plan that costs least per year. Press "Start" first.</p>
    <button class="dk-btn dk-mt-8" type="button" data-start>Start</button>
    <div class="dk-mt-8 dk-fs-12 dk-overflow-x-auto" data-plans>${fixed
      ? `<table class="dk-collapse dk-w-full">
          <thead><tr><th class="dk-text-start dk-p-4" scope="col">For ${SEATS} users</th>${PLANS.map((p) => `<th class="dk-p-4-2 dk-text-center" scope="col">${p.name}<br><span class="dk-fw-400">$${p.yearly(SEATS).toLocaleString('en-US')}<br>a year</span></th>`).join('')}</tr></thead>
          <tbody>${ROWS.map(([label, f]) => `<tr><th class="dk-text-start dk-p-4-2 dk-border-t dk-fw-500" scope="row">${label}</th>${PLANS.map((p) => `<td class="dk-text-center dk-p-4-2 dk-border-t">${cell(f(p))}</td>`).join('')}</tr>`).join('')}
          <tr><td></td>${PLANS.map((p) => `<td class="dk-text-center dk-p-4-2"><button class="dk-btn" type="button" data-pick="${p.id}" aria-label="Choose ${p.name}">Choose</button></td>`).join('')}</tr></tbody></table>`
      : `<div class="dk-grid dk-cols-150 dk-gap-8">${PLANS.map((p) => `<div class="dk-border dk-r-8 dk-p-8" style="${p.id === 'business' ? 'border-width:2px;' : ''};"><strong>${p.name}</strong>${p.id === 'business' ? ' <span class="dk-fs-11">Most powerful</span>' : ''}<div>${p.label}</div><ul class="dk-m-6-0 dk-p-is-18">${p.perks.map((x) => `<li>${x}</li>`).join('')}</ul><button class="dk-btn" type="button" data-pick="${p.id}">Choose ${p.name}</button></div>`).join('')}</div>`}</div>
    <div class="dk-mt-6 dk-fs-13 dk-lh-16 dk-ink" data-out role="status"></div>`;
  const $ = (s) => vp.querySelector(s);
  let t0 = 0;
  $('[data-start]').addEventListener('click', () => { t0 = performance.now(); $('[data-out]').textContent = 'Timer started. Choose a plan.'; });
  vp.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const p = PLANS.find((x) => x.id === b.dataset.pick);
    const secs = t0 ? `${((performance.now() - t0) / 1000).toFixed(1)} s` : 'no timer (press Start first)';
    const right = p === best;
    $('[data-out]').innerHTML = `${right ? `<strong class="dk-ok">Right:</strong>` : `<strong class="dk-bad">Not quite:</strong>`} ${p.name} costs $${p.yearly(SEATS).toLocaleString('en-US')} a year for ${SEATS} users${p.sso ? '' : ' and has no SSO'}. ${right ? '' : `${best.name} has SSO for $${best.yearly(SEATS).toLocaleString('en-US')}. `}Time: ${secs}.`;
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
