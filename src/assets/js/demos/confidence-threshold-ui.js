import { wireToggleDemo } from './_demo-utils.js';

const SUGGESTIONS = [
  { label: 'Categorize as "Billing question"', confidence: 0.97 },
  { label: 'Categorize as "Refund eligible"', confidence: 0.54 },
  { label: 'Categorize as "Feature request"', confidence: 0.89 },
  { label: 'Categorize as "Refund eligible"', confidence: 0.61 },
];
const THRESHOLD = 0.8;
function rowHTML(s, applied, reviewing, i) {
  const pct = Math.round(s.confidence * 100);
  let statusHTML;
  if (applied) {
    statusHTML = '<span class="dk-ok" data-no-mark>✓ Applied</span>';
  } else if (reviewing) {
    statusHTML = `<span><span class="dk-warn">Needs review</span><button class="dk-btn dk-ml-6" type="button" data-act="accept" data-i="${i}">Accept</button><button class="dk-btn dk-ml-6" type="button" data-act="reject" data-i="${i}">Reject</button></span>`;
  } else {
    // broken mode drops the score, like the integration it models
    statusHTML = '<span class="dk-ok" data-no-mark>✓ Applied</span>';
    return `<div class="dk-flex dk-between dk-items-center dk-p-8-10 dk-border dk-r-6 dk-mb-6 dk-fs-12">
    <span>${s.label}</span>
    ${statusHTML}
  </div>`;
  }
  return `<div class="dk-flex dk-between dk-items-center dk-p-8-10 dk-border dk-r-6 dk-mb-6 dk-fs-12">
    <span>${s.label} <span class="dk-faint">(confidence ${pct}%)</span></span>
    ${statusHTML}
  </div>`;
}

function renderBroken(vp) {
  vp.innerHTML = `
    <p class="dk-fs-12 dk-faint dk-m-b10">Every suggestion applies immediately, regardless of confidence.</p>
    ${SUGGESTIONS.map((s) => rowHTML(s, false, false)).join('')}
  `;
}

function renderFixed(vp) {
  vp.innerHTML = `
    <p class="dk-fs-12 dk-faint dk-m-b10">Only suggestions at or above ${Math.round(THRESHOLD * 100)}% confidence apply automatically.</p>
    <div data-rows></div>
  `;
  const state = SUGGESTIONS.map((s) => (s.confidence >= THRESHOLD ? 'applied' : 'review'));
  const rows = vp.querySelector('[data-rows]');
  const draw = () => {
    rows.innerHTML = SUGGESTIONS.map((s, i) => (state[i] === 'rejected'
      ? `<div class="dk-p-8-10 dk-border-dashed dk-r-6 dk-mb-6 dk-fs-12 dk-faint"><s>${s.label}</s> rejected</div>`
      : rowHTML(s, state[i] === 'applied', state[i] === 'review', i))).join('');
  };
  rows.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    state[+b.dataset.i] = b.dataset.act === 'accept' ? 'applied' : 'rejected';
    draw();
  });
  draw();
}

export function initDemo(root) {
  wireToggleDemo(root, { renderBroken, renderFixed });
}
