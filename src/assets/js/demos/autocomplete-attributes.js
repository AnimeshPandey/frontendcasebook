/**
 * demos/autocomplete-attributes.js
 * Export: initDemo(root)
 *
 * A change-password form, autofilled by a simulated password manager.
 * No page can script a real one, so broken mode shows one plausible
 * heuristic guess (real heuristics vary by browser and aren't standardized);
 * fixed mode shows what the tokens let any manager do.
 */
import { wireToggleDemo } from './_demo-utils.js';

const SAVED = 'x9!qP2vR#mK7';
const GENERATED = 'Tq4$wN8!zLr2#Hc6';

const FIELDS = [
  { id: 'aca-current', label: 'Current password', token: 'current-password' },
  { id: 'aca-new', label: 'New password', token: 'new-password' },
  { id: 'aca-confirm', label: 'Confirm new password', token: 'new-password' },
];

function fieldRow({ id, label, token }, withTokens) {
  return `
    <div style="margin-bottom:10px;">
      <label for="${id}" style="font-size:12px;color:var(--casebook-ink-muted);display:block;margin-bottom:4px;">${label}</label>
      <input id="${id}" type="password" ${withTokens ? `autocomplete="${token}"` : ''} style="width:100%;padding:8px 10px;border-radius:6px;border:1px solid var(--casebook-border);background:var(--casebook-bg);color:var(--casebook-ink);font-size:16px;box-sizing:border-box;" />
    </div>`;
}

function simulateAutofill(vp, withTokens) {
  const [cur, next, confirm] = FIELDS.map((f) => vp.querySelector('#' + f.id));
  if (withTokens) {
    cur.value = SAVED;
    next.value = GENERATED;
    confirm.value = GENERATED;
    return [
      '✓ Current password: autocomplete="current-password", filled with the saved password.',
      '✓ New and confirm: autocomplete="new-password", offered one generated strong password for both.',
      '✓ Submit: new password differs from the old one, and the manager knows which to save.',
    ];
  }
  cur.value = SAVED;
  next.value = SAVED;
  confirm.value = SAVED;
  return [
    '? No tokens: three type="password" fields, and the guess can\'t tell current from new.',
    '✗ This guess filled the saved password into all three fields.',
    '✗ Submit: "Your new password must be different from your current one."',
  ];
}

function renderPanel(vp, withTokens) {
  const idPrefix = withTokens ? 'aca-fixed' : 'aca-broken';
  vp.innerHTML = `
    <p style="font-size:11px;color:var(--casebook-ink-faint);margin:0 0 10px;">${withTokens
    ? '✓ autocomplete="current-password" on the first field, "new-password" on the other two.'
    : '✗ No autocomplete attribute on any field. The manager has to guess.'}</p>
    ${FIELDS.map((f) => fieldRow(f, withTokens)).join('')}
    <button id="${idPrefix}-fill" type="button" style="margin-top:4px;padding:7px 14px;min-height:36px;background:var(--casebook-accent);color:var(--casebook-accent-contrast);border:none;border-radius:6px;font-size:12px;cursor:pointer;">▶ Simulate autofill</button>
    <div id="${idPrefix}-result" style="font-size:12px;color:var(--casebook-ink-muted);margin-top:10px;min-height:34px;"></div>
  `;
  vp.querySelector(`#${idPrefix}-fill`).addEventListener('click', () => {
    vp.querySelector(`#${idPrefix}-result`).innerHTML = simulateAutofill(vp, withTokens).join('<br>');
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => renderPanel(vp, false),
    renderFixed: (vp) => renderPanel(vp, true),
  });
}
