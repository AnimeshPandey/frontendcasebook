import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
// Hours after the contract ended, Friday 17:00.
export const CHECKS = [{ name: 'Fri 18:00', t: 1 }, { name: 'Mon 09:00', t: 64 }];
const SCIM_AT = 40 / 60;
const NEVER = Infinity;
// ssoOnly: when this stops working if only the identity provider acts.
export const WAYS = [
  { name: 'Sign in again', note: 'the identity provider refuses', ssoOnly: 0 },
  { name: 'Browser session', note: '12-hour cookie from 16:00', ssoOnly: 11 },
  { name: 'Remember-me cookie', note: '30 days, set on Monday', ssoOnly: 24 * 26 },
  { name: 'Personal API token', note: 'made last year, never expires', ssoOnly: NEVER },
  { name: 'Open tab', note: 'customer list on screen', ssoOnly: NEVER },
];
export const endsAt = (way, fixed) => (fixed ? Math.min(way.ssoOnly, SCIM_AT) : way.ssoOnly);
export const open = (fixed, t) => WAYS.filter((w) => endsAt(w, fixed) > t).length;

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">A contractor's last day is Friday. At 17:00 HR ends the contract and IT disables the account in the company's identity provider. ${fixed ? 'A SCIM update reaches the app 40 minutes later. The app marks the account inactive, ends its sessions, revokes its tokens and signs out its open tabs.' : 'The app uses single sign-on, so it hears about this only when someone signs in.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Disable the account</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const cell = (w, c) => { const on = endsAt(w, fixed) > c.t; return `<td style="padding:6px 0 6px 8px;text-align:right;white-space:nowrap;color:${on ? BAD : OK};">${on ? 'works' : 'ended'}</td>`; };
    const left = CHECKS.map((c) => open(fixed, c.t));
    vp.querySelector('[data-out]').innerHTML = `
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <caption style="text-align:left;padding-bottom:4px;color:var(--casebook-ink-muted);">The contractor's ways into the app</caption>
        <thead><tr><th scope="col" style="text-align:left;font-weight:600;">Way in</th>${CHECKS.map((c) => `<th scope="col" style="text-align:right;font-weight:600;white-space:nowrap;padding-left:8px;">${c.name}</th>`).join('')}</tr></thead>
        <tbody>${WAYS.map((w) => `<tr style="border-top:1px solid var(--casebook-border);"><th scope="row" style="text-align:left;font-weight:400;padding:6px 0;">${w.name}<br><span style="font-size:12px;color:var(--casebook-ink-muted);">${w.note}</span></th>${CHECKS.map((c) => cell(w, c)).join('')}</tr>`).join('')}</tbody>
      </table>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">0 of ${WAYS.length} still work an hour later.</strong> Access ended at 17:40, when the update arrived.`
        : `<strong style="color:${BAD};">${left[0]} of ${WAYS.length} still work an hour later, and ${left[1]} on Monday morning.</strong> Only the door they would have to sign in through is closed.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
