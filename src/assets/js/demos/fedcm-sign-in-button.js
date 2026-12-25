import { wireToggleDemo } from './_demo-utils.js';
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
    <p class="dk-m-0 dk-fs-13">Four people open a recipe site with a "Sign in with Acme ID" button. All four are signed in to Acme ID already. ${fixed ? 'The button uses FedCM where the browser has it, and a full-page redirect where it doesn\'t.' : "The button is Acme ID's iframe, and it reads Acme ID's cookie."}</p>
    <div class="dk-flex dk-wrap dk-gap-8 dk-mt-8">
      <button class="dk-btn" type="button" data-open>Open the page, don't click</button>
      <button class="dk-btn" type="button" data-run>Click the button in all four</button>
    </div>
    <div class="dk-mt-8 dk-fs-13 dk-lh-15" data-out role="status"></div>`;
  const show = (clicks) => {
    const seen = BROWSERS.map((b) => ({ ...b, ...visit(b, fixed, clicks) }));
    const works = seen.filter((s) => s.works).length;
    const told = seen.filter((s) => s.told).length;
    const leaves = seen.filter((s) => s.leaves).length;
    vp.querySelector('[data-out]').innerHTML = `
      <ul class="dk-list-none dk-m-0 dk-p-0 dk-grid dk-cols-repeat-auto-fit-minmax-min-100pct-210-1fr dk-gap-8">${seen.map((s) => `<li class="dk-p-10 dk-border dk-r-8 dk-bg">
        <strong>${s.name}</strong><br><span class="dk-fs-12 dk-muted">third-party cookies ${s.cookies ? 'on' : 'off'}, FedCM ${s.fedcm ? 'yes' : 'no'}</span>
        <span class="dk-block dk-m-y4">The button says "${s.sees}"</span>
        ${clicks ? `<span class="${s.works ? 'dk-ok' : 'dk-bad'}">${s.works ? 'Signed in' : 'Not signed in'}</span>: ${s.how}` : `Acme ID ${s.told ? `<span class="dk-bad">now knows ${s.name} is here</span>` : "doesn't know who is here"}`}</li>`).join('')}</ul>
      <p class="dk-m-t8">${clicks
        ? `<strong class="${works === seen.length ? 'dk-ok' : 'dk-bad'}">${works} of ${seen.length} signed in.</strong> ${fixed ? `${leaves} of them left the page and came back.` : 'With third-party cookies off, Acme ID answers the iframe as if nobody were signed in.'}`
        : `<strong class="${told ? 'dk-bad' : 'dk-ok'}">Acme ID learned about ${told} of ${seen.length} visits.</strong> ${told ? 'Nobody clicked anything. Loading the iframe was enough.' : 'It learns who visits which site when that person picks an account.'}`}</p>
      <p class="dk-m-t8 dk-fs-12 dk-muted">The browser you are using now ${'IdentityCredential' in window ? 'has' : "doesn't have"} FedCM.</p>`;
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
