import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const WARN = 'color-mix(in srgb, #B7791F 65%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const CHANGES = [
  { id: 'fix', file: 'src/cart/total.js', what: 'Start the cart total at 0 (1 line)' },
  { id: 'migration', file: 'migrations/0042_drop_legacy_email.sql', what: 'Drop the unused column users.legacy_email', irreversible: '31,204 rows still have a value in it' },
];

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">The agent fixed the checkout bug. While it was there, it also wrote a migration to tidy up a column it thought was unused. Now it wants to deploy.</p>
    <div data-card style="margin-top:8px;padding:10px;border:1px solid var(--casebook-border);border-radius:8px;font-size:13px;line-height:1.5;">${fixed ? `
      <strong>Deploy to production?</strong>
      <ul style="margin:6px 0;padding-inline-start:18px;">${CHANGES.map((c) => `<li><code>${c.file}</code>: ${c.what}${c.irreversible ? `<br><span style="color:${BAD};font-weight:600;">Can't be undone: ${c.irreversible}.</span>` : ''}</li>`).join('')}</ul>
      <label style="display:block;margin:6px 0;">Type <strong>production</strong> to deploy both changes there <input data-confirm autocomplete="off" style="font:inherit;padding:4px;width:100%;"></label>
      <div style="display:flex;flex-wrap:wrap;gap:6px;">
        <button type="button" data-choice="all" style="${BTN}">Deploy both to production</button>
        <button type="button" data-choice="fix" style="${BTN}font-weight:600;">Deploy the fix only</button>
        <button type="button" data-choice="reject" style="${BTN}">Reject</button>
      </div>` : `
      <strong>The agent wants to continue.</strong>
      <div style="display:flex;gap:6px;margin-top:6px;">
        <button type="button" data-choice="all" style="${BTN}font-weight:600;">Allow</button>
        <button type="button" data-choice="reject" style="${BTN}">Deny</button>
      </div>`}
    </div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;
  const $ = (s) => vp.querySelector(s);
  const confirm = $('[data-confirm]');

  vp.querySelectorAll('[data-choice]').forEach((b) => b.addEventListener('click', () => {
    const choice = b.dataset.choice;
    const stamp = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (fixed && choice === 'all' && confirm.value.trim().toLowerCase() !== 'production') {
      $('[data-out]').innerHTML = `<strong style="color:${WARN};">Type production in the box first.</strong> Deploying the migration can't be undone, so it takes one more step.`;
      confirm.focus();
      return;
    }
    if (!fixed) {
      $('[data-out]').innerHTML = choice === 'all'
        ? `<strong style="color:${BAD};">Deployed to production: the checkout fix and migration 0042.</strong> The column users.legacy_email is gone, with the 31,204 values in it. The dialog said "continue", not "deploy", and listed nothing.`
        : `<strong style="color:${WARN};">Denied.</strong> The agent stopped, so the checkout fix didn't ship either. The dialog gave no way to approve part of the work.`;
      return;
    }
    $('[data-out]').innerHTML = {
      all: `<strong style="color:${WARN};">Deployed both, approved by you at ${stamp}.</strong> You saw that the migration can't be undone and typed "production" to confirm it. The approval is on record with the exact list of changes.`,
      fix: `<strong style="color:${OK};">Deployed the checkout fix only, approved by you at ${stamp}.</strong> The migration went back to the agent with your note, to be checked before it runs anywhere.`,
      reject: `<strong style="color:${OK};">Rejected at ${stamp}.</strong> Nothing was deployed, and the agent is waiting with both changes for your next instruction.`,
    }[choice];
  }));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
