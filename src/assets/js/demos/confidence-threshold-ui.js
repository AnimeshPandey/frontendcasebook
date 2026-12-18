import { wireToggleDemo } from './_demo-utils.js';

const SUGGESTIONS = [
  { label: 'Categorize as "Billing question"', confidence: 0.97 },
  { label: 'Categorize as "Refund eligible"', confidence: 0.54 },
  { label: 'Categorize as "Feature request"', confidence: 0.89 },
  { label: 'Categorize as "Refund eligible"', confidence: 0.61 },
];
const THRESHOLD = 0.8;

const BTN = 'padding:4px 10px;min-height:32px;margin-left:6px;border:1px solid var(--casebook-border);border-radius:6px;background:var(--casebook-surface-2);color:var(--casebook-ink);font:inherit;cursor:pointer;';
function rowHTML(s, applied, reviewing, i) {
  const pct = Math.round(s.confidence * 100);
  let statusHTML;
  if (applied) {
    statusHTML = '<span style="color:var(--casebook-ok);">✓ Applied</span>';
  } else if (reviewing) {
    statusHTML = `<span><span style="color:var(--casebook-warn);">⏸ Needs review</span><button type="button" data-act="accept" data-i="${i}" style="${BTN}">Accept</button><button type="button" data-act="reject" data-i="${i}" style="${BTN}">Reject</button></span>`;
  } else {
    // broken mode drops the score, like the integration it models
    statusHTML = '<span style="color:var(--casebook-ok);">✓ Applied</span>';
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;margin-bottom:6px;font-size:12px;">
    <span>${s.label}</span>
    ${statusHTML}
  </div>`;
  }
  return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--casebook-border);border-radius:6px;margin-bottom:6px;font-size:12px;">
    <span>${s.label} <span style="color:var(--casebook-ink-faint);">(confidence ${pct}%)</span></span>
    ${statusHTML}
  </div>`;
}

function renderBroken(vp) {
  vp.innerHTML = `
    <p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 10px;">Every suggestion applies immediately, regardless of confidence.</p>
    ${SUGGESTIONS.map((s) => rowHTML(s, false, false)).join('')}
  `;
}

function renderFixed(vp) {
  vp.innerHTML = `
    <p style="font-size:12px;color:var(--casebook-ink-faint);margin:0 0 10px;">Only suggestions at or above ${Math.round(THRESHOLD * 100)}% confidence apply automatically.</p>
    <div data-rows></div>
  `;
  const state = SUGGESTIONS.map((s) => (s.confidence >= THRESHOLD ? 'applied' : 'review'));
  const rows = vp.querySelector('[data-rows]');
  const draw = () => {
    rows.innerHTML = SUGGESTIONS.map((s, i) => (state[i] === 'rejected'
      ? `<div style="padding:8px 10px;border:1px dashed var(--casebook-border);border-radius:6px;margin-bottom:6px;font-size:12px;color:var(--casebook-ink-faint);"><s>${s.label}</s> rejected</div>`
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
