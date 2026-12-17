import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
export const BROWSERS = [
  { name: 'Ana', cookies: true, fedcm: true },
  { name: 'Ben', cookies: false, fedcm: true },
  { name: 'Chi', cookies: false, fedcm: false },
  { name: 'Dev', cookies: true, fedcm: false },
];
export function visit(b, fixed, clicks) {
  if (!fixed) return { sees: b.cookies ? `Continue as ${b.name}` : 'Sign in', works: b.cookies, how: b.cookies ? 'signed in from the iframe' : 'the iframe asks Acme ID who this is, and its cookie is not sent', told: b.cookies && !clicks, leaves: false };
  return { sees: 'Continue with Acme ID', works: true, how: b.fedcm ? `the browser shows its own "Continue as ${b.name}"` : 'goes to Acme ID and comes back', told: false, leaves: !b.fedcm };
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Four people open a recipe site with a "Sign in with Acme ID" button. All four are signed in to Acme ID already. ${fixed ? 'The button uses FedCM where the browser has it, and a full-page redirect where it doesn\'t.' : "The button is Acme ID's iframe, and it reads Acme ID's cookie."}</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-open style="${BTN}font-weight:600;">Open the page, don't click</button>
      <button type="button" data-run style="${BTN}font-weight:600;">Click the button in all four</button>
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  const show = (clicks) => {
    const seen = BROWSERS.map((b) => ({ ...b, ...visit(b, fixed, clicks) }));
    const works = seen.filter((s) => s.works).length;
    const told = seen.filter((s) => s.told).length;
    const leaves = seen.filter((s) => s.leaves).length;
    vp.querySelector('[data-out]').innerHTML = `
      <ul style="list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px;">${seen.map((s) => `<li style="padding:10px;border:1px solid var(--casebook-border);border-radius:8px;background:var(--casebook-bg);">
        <strong>${s.name}</strong><br><span style="font-size:12px;color:var(--casebook-ink-muted);">third-party cookies ${s.cookies ? 'on' : 'off'}, FedCM ${s.fedcm ? 'yes' : 'no'}</span>
        <span style="display:block;margin:4px 0;">The button says "${s.sees}"</span>
        ${clicks ? `<span style="color:${s.works ? OK : BAD};">${s.works ? 'Signed in' : 'Not signed in'}</span>: ${s.how}` : `Acme ID ${s.told ? `<span style="color:${BAD};">now knows ${s.name} is here</span>` : "doesn't know who is here"}`}</li>`).join('')}</ul>
      <p style="margin:8px 0 0;">${clicks
        ? `<strong style="color:${works === seen.length ? OK : BAD};">${works} of ${seen.length} signed in.</strong> ${fixed ? `${leaves} of them left the page and came back.` : 'With third-party cookies off, Acme ID answers the iframe as if nobody were signed in.'}`
        : `<strong style="color:${told ? BAD : OK};">Acme ID learned about ${told} of ${seen.length} visits.</strong> ${told ? 'Nobody clicked anything. Loading the iframe was enough.' : 'It learns who visits which site when that person picks an account.'}`}</p>
      <p style="margin:8px 0 0;font-size:12px;color:var(--casebook-ink-muted);">The browser you are using now ${'IdentityCredential' in window ? 'has' : "doesn't have"} FedCM.</p>`;
  };
  vp.querySelector('[data-open]').addEventListener('click', () => show(false));
  vp.querySelector('[data-run]').addEventListener('click', () => show(true));
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
