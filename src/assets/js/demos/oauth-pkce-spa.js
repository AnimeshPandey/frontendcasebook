import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomString = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const sha256 = async (text) => b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const short = (s) => `${s.slice(0, 10)}…${s.slice(-6)}`;

function authServer() {
  const codes = new Map();
  return {
    authorize(challenge) {
      const code = 'c_' + randomString(9);
      codes.set(code, { challenge, used: false });
      return code;
    },
    async token(code, verifier) {
      const entry = codes.get(code);
      if (!entry || entry.used) return { error: 'invalid_grant', why: 'code unknown or already used' };
      if (entry.challenge) {
        if (!verifier) return { error: 'invalid_grant', why: 'code_verifier missing' };
        if (await sha256(verifier) !== entry.challenge) return { error: 'invalid_grant', why: 'code_verifier does not match the challenge' };
      }
      entry.used = true;
      return { access_token: 'at_' + randomString(12) };
    },
  };
}

function setup(vp, mode) {
  vp.innerHTML = `
    <div style="display:flex;flex-wrap:wrap;gap:8px;">
      <button type="button" data-signin style="${BTN}font-weight:600;">Sign in</button>
      <button type="button" data-steal style="${BTN}" disabled>Attacker redeems the leaked code</button>
      <button type="button" data-app style="${BTN}" disabled>App redeems the code</button>
    </div>
    <div role="log" aria-label="OAuth steps"><ol data-log style="margin:10px 0 0;padding-inline-start:20px;font-size:13px;line-height:1.6;color:var(--casebook-ink);word-break:break-word;"></ol></div>
    <div data-out role="status" style="margin-top:6px;font-size:13px;line-height:1.6;color:var(--casebook-ink);"></div>`;

  const $ = (s) => vp.querySelector(s);
  const log = (html) => { const li = document.createElement('li'); li.innerHTML = html; $('[data-log]').append(li); };
  let server, code, verifier;

  $('[data-signin]').addEventListener('click', async () => {
    server = authServer();
    $('[data-log]').innerHTML = '';
    $('[data-out]').textContent = '';
    let challenge = null;
    if (mode === 'fixed') {
      verifier = randomString(32);
      challenge = await sha256(verifier);
      log(`App makes a secret <code>code_verifier</code> (${verifier.length} chars, kept in this tab): <code>${short(verifier)}</code>`);
      log(`App sends only its SHA-256 hash, the <code>code_challenge</code>: <code>${short(challenge)}</code>`);
    } else {
      verifier = null;
      log('App redirects to the sign-in page with its <code>client_id</code>. A browser app has no client secret.');
    }
    code = server.authorize(challenge);
    log(`Sign-in server redirects back to <code>/callback?code=${code}</code>. The code is now in the URL, the history and any logs that saw it.`);
    $('[data-steal]').disabled = false;
    $('[data-app]').disabled = false;
  });

  $('[data-steal]').addEventListener('click', async () => {
    const res = await server.token(code, mode === 'fixed' ? randomString(32) : null);
    log(res.access_token
      ? `Attacker posts the code to <code>/token</code> and gets <strong style="color:${BAD};">an access token for your account</strong>.`
      : `Attacker posts the code with a guessed verifier: <strong style="color:${OK};">${res.error}</strong> (${res.why}).`);
  });

  $('[data-app]').addEventListener('click', async () => {
    const res = await server.token(code, verifier);
    log(res.access_token
      ? `App posts the code${verifier ? ' and its verifier' : ''}: <strong style="color:${OK};">token issued</strong>.`
      : `App posts the code: <strong style="color:${BAD};">${res.error}</strong> (${res.why}).`);
    $('[data-out]').textContent = mode === 'fixed'
      ? 'Only the tab holding the verifier can turn the code into a token. The server hashes the verifier and compares.'
      : 'Without PKCE, the code alone is enough, so whoever redeems it first wins.';
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
