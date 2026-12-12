import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const RP_ID = 'example.com';
const FAKE = 'example-login.com';
const VISITORS = 727;
const STEP = 30;
export const HOSTS = ['example.com', 'login.example.com', 'example-login.com', 'example.com.sign-in.net'];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rpIdAllowed = (host, rpId) => host === rpId || host.endsWith(`.${rpId}`);

// The real site accepts the current 30-second code and the one before it.
export function campaign(factor, seed = 75) {
  const r = rng(seed);
  let taken = 0;
  for (let i = 0; i < VISITORS; i++) {
    if (factor === 'passkey') { if (rpIdAllowed(FAKE, RP_ID)) taken++; continue; }
    const typedAt = r() * STEP;
    const relay = 3 + r() * 40;
    if (typedAt + relay < 2 * STEP) taken++;
  }
  return taken;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <div style="display:flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid var(--casebook-border);border-radius:6px;font-size:13px;"><span aria-hidden="true">🔒</span><span>https://<strong>${FAKE}</strong>/sign-in</span></div>
    <p style="margin:8px 0 0;font-size:13px;">A phishing email sends people to a copy of the real sign-in page. ${VISITORS} of them do what it asks. ${fixed ? 'The real site, example.com, signs people in with a passkey.' : 'The real site, example.com, asks for a password and then a 6-digit code from an app. The fake page forwards both to the real site as soon as they are typed.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Run the phishing campaign</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.6;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', () => {
    const taken = campaign(fixed ? 'passkey' : 'code');
    const rule = HOSTS.map((h) => `<li style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;"><code style="overflow-wrap:anywhere;justify-self:start;">${h}</code><span>${rpIdAllowed(h, RP_ID) ? `<span style="color:${OK};">may use it</span>` : `<span style="color:${BAD};">refused</span>`}</span></li>`).join('');
    vp.querySelector('[data-out]').innerHTML = fixed
      ? `<strong style="color:${OK};">0 of ${VISITORS} accounts taken over.</strong> The passkey belongs to <code>${RP_ID}</code>, and the browser only offers it to that host or its subdomains. On <code>${FAKE}</code> there is nothing to type and nothing to forward.
        <p style="margin:6px 0 2px;">Which pages the browser lets ask for the <code>${RP_ID}</code> passkey:</p>
        <ul role="list" style="list-style:none;padding:0;margin:0;display:grid;gap:3px;">${rule}</ul>`
      : `<strong style="color:${BAD};">${taken} of ${VISITORS} accounts taken over.</strong> The password is a secret the user can hand to anyone, and the code is too: forwarded within seconds, it reaches the real site while it is still valid. Only the ${VISITORS - taken} people whose code was forwarded too late kept their account. The person decided whether the page was real, and a good copy fooled them.`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
