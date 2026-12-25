/**
 * demos/anchoring-first-number.js
 * Export: initDemo(root, { demoType })
 * demoType "toggle": renders the same 3 pricing tiers (identical prices,
 * features, and "Most popular" highlight on Pro) in both modes — the only
 * difference is left-to-right order. "Broken" = ascending (cheapest-first,
 * the un-examined default). "Fixed" = descending (priciest-first, anchors
 * the reader high before they reach the Pro tier).
 */
import { wireToggleDemo } from './_demo-utils.js';

const TIERS = [
  { name: 'Basic', price: 9, features: ['1 project', 'Community support'] },
  { name: 'Pro', price: 29, features: ['Unlimited projects', 'Priority support', 'Team seats'], popular: true },
  { name: 'Enterprise', price: 99, features: ['Everything in Pro', 'SSO', 'Dedicated account manager'] },
];

function card(tier) {
  const border = tier.popular ? '2px solid var(--casebook-accent)' : '1px solid var(--casebook-border)';
  return `
    <div class="dk-flex-1 dk-min-w-130 dk-r-10 dk-p-14 dk-relative dk-bg" style="border:${border};">
      ${tier.popular ? '<div class="dk-absolute dk-top-10 dk-left-50pct dk-transform-translatex-50pct dk-bg-accent dk-on-accent dk-fs-11 dk-fw-700 dk-p-2-8 dk-r-999">MOST POPULAR</div>' : ''}
      <div class="dk-fs-12-5 dk-fw-700 dk-mb-4">${tier.name}</div>
      <div class="dk-fs-22 dk-fw-700 dk-mb-8">$${tier.price}<span class="dk-fs-11 dk-fw-400 dk-faint">/mo</span></div>
      <ul class="dk-m-0 dk-pl-16 dk-fs-11-5 dk-faint dk-lh-16">
        ${tier.features.map((f) => `<li>${f}</li>`).join('')}
      </ul>
    </div>
  `;
}

function setup(vp, mode) {
  const ordered = mode === 'broken' ? TIERS : [...TIERS].reverse();
  vp.innerHTML = `
    <div class="dk-fs-11 dk-faint dk-mb-10">
      ${mode === 'broken' ? 'Ordered cheapest → most expensive' : 'Ordered most expensive → cheapest'}
    </div>
    <div class="dk-flex dk-gap-10 dk-wrap">
      ${ordered.map(card).join('')}
    </div>
  `;
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
