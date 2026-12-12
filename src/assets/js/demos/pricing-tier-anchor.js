import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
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
    <p style="margin:0;font-size:13px;"><strong>Your task:</strong> your team of ${SEATS} needs single sign-on. Pick the plan that costs least per year. Press "Start" first.</p>
    <button type="button" data-start style="${BTN}font-weight:600;margin-top:8px;">Start</button>
    <div data-plans style="margin-top:8px;font-size:12px;overflow-x:auto;">${fixed
      ? `<table style="border-collapse:collapse;width:100%;">
          <thead><tr><th scope="col" style="text-align:start;padding:4px;">For ${SEATS} users</th>${PLANS.map((p) => `<th scope="col" style="padding:4px 2px;text-align:center;">${p.name}<br><span style="font-weight:400;">$${p.yearly(SEATS).toLocaleString('en-US')}<br>a year</span></th>`).join('')}</tr></thead>
          <tbody>${ROWS.map(([label, f]) => `<tr><th scope="row" style="text-align:start;padding:4px 2px;border-top:1px solid var(--casebook-border);font-weight:500;">${label}</th>${PLANS.map((p) => `<td style="text-align:center;padding:4px 2px;border-top:1px solid var(--casebook-border);">${cell(f(p))}</td>`).join('')}</tr>`).join('')}
          <tr><td></td>${PLANS.map((p) => `<td style="text-align:center;padding:4px 2px;"><button type="button" data-pick="${p.id}" aria-label="Choose ${p.name}" style="${BTN}min-height:36px;padding:6px 4px;">Choose</button></td>`).join('')}</tr></tbody></table>`
      : `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;">${PLANS.map((p) => `<div style="border:1px solid var(--casebook-border);border-radius:8px;padding:8px;${p.id === 'business' ? 'border-width:2px;' : ''}"><strong>${p.name}</strong>${p.id === 'business' ? ' <span style="font-size:11px;">Most powerful</span>' : ''}<div>${p.label}</div><ul style="margin:6px 0;padding-inline-start:18px;">${p.perks.map((x) => `<li>${x}</li>`).join('')}</ul><button type="button" data-pick="${p.id}" style="${BTN}min-height:36px;">Choose ${p.name}</button></div>`).join('')}</div>`}</div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  let t0 = 0;
  $('[data-start]').addEventListener('click', () => { t0 = performance.now(); $('[data-out]').textContent = 'Timer started. Choose a plan.'; });
  vp.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const p = PLANS.find((x) => x.id === b.dataset.pick);
    const secs = t0 ? `${((performance.now() - t0) / 1000).toFixed(1)} s` : 'no timer (press Start first)';
    const right = p === best;
    $('[data-out]').innerHTML = `${right ? `<strong style="color:${OK};">Right:</strong>` : `<strong style="color:${BAD};">Not quite:</strong>`} ${p.name} costs $${p.yearly(SEATS).toLocaleString('en-US')} a year for ${SEATS} users${p.sso ? '' : ' and has no SSO'}. ${right ? '' : `${best.name} has SSO for $${best.yearly(SEATS).toLocaleString('en-US')}. `}Time: ${secs}.`;
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
