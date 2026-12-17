import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
const P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const newPair = () => crypto.subtle.generateKey(P256, false, ['sign', 'verify']);

async function app(fixed) {
  const device = await newPair();
  const jar = [{ name: 'session', value: crypto.randomUUID(), httpOnly: true }];
  const page = { customer: 'Nadia Petrov, balance $18,204' };
  return {
    device,
    page,
    documentCookie: () => jar.filter((c) => !c.httpOnly).map((c) => `${c.name}=${c.value}`).join('; '),
    cookiesApi: () => jar.map((c) => ({ ...c })),
    async request({ cookie, key, change, passkey }) {
      if (cookie !== jar[0].value) return false;
      if (fixed) {
        const challenge = crypto.getRandomValues(new Uint8Array(32));
        const proof = await crypto.subtle.sign(SIGN, key, challenge);
        if (!(await crypto.subtle.verify(SIGN, device.publicKey, proof, challenge))) return false;
        if (change && !passkey) return false;
      }
      return true;
    },
  };
}

export async function attack(fixed) {
  const a = await app(fixed);
  const thief = await newPair();
  const stolen = a.cookiesApi()[0].value;
  const inTab = { cookie: stolen, key: a.device.privateKey };
  return [
    { what: 'Read the cookie from the page', works: a.documentCookie() !== '', why: 'document.cookie is empty, because the cookie is HttpOnly' },
    { what: 'Copy the cookie with the extension API and use it on another computer', works: await a.request({ cookie: stolen, key: thief.privateKey }), why: fixed ? `it copied ${stolen.slice(0, 8)}…, but that computer can't sign the server's challenge` : `it copied ${stolen.slice(0, 8)}…, HttpOnly or not` },
    { what: 'Read what is on the screen', works: Boolean(a.page.customer), why: `"${a.page.customer}"` },
    { what: 'Change the recovery email from the open tab', works: await a.request({ ...inTab, change: 'email' }), why: fixed ? 'the app asks for a passkey, and an extension can\'t press your finger on the sensor' : 'the request looks like yours' },
    { what: 'Change the payout account from the open tab', works: await a.request({ ...inTab, change: 'payout' }), why: fixed ? 'the app asks for a passkey again' : 'the request looks like yours' },
  ];
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">You are signed in to your bank, and a coupon extension you installed last year gets an update from its new owner. It can run on every site and has the <code>cookies</code> permission. ${fixed ? 'The bank ties the session to a key that stays on your computer, and asks for a passkey before big changes.' : 'The bank keeps the session in an HttpOnly cookie.'}</p>
    <button type="button" data-run style="${BTN}font-weight:600;margin-top:8px;">Install the update</button>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    const rows = await attack(fixed);
    const n = rows.filter((r) => r.works).length;
    vp.querySelector('[data-out]').innerHTML = `
      <ol style="margin:0;padding-left:22px;">${rows.map((r) => `<li style="padding:5px 0;">${r.what}: <strong style="color:${r.works ? BAD : OK};">${r.works ? 'worked' : 'blocked'}</strong><br><span style="font-size:12px;color:var(--casebook-ink-muted);overflow-wrap:anywhere;">${r.why}</span></li>`).join('')}</ol>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">${n} of ${rows.length} worked.</strong> It can still read the page you have open. No website can stop that, so leave out what the page doesn't need to show.`
        : `<strong style="color:${BAD};">${n} of ${rows.length} worked.</strong> HttpOnly stopped the page script, and the extension has its own way to the cookie.`}</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
