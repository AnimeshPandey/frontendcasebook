import { wireToggleDemo } from './_demo-utils.js';

const OK = 'color-mix(in srgb, #2F8A4A 70%, var(--casebook-ink))';
const BAD = 'color-mix(in srgb, #CC4B3C 70%, var(--casebook-ink))';
const BTN = 'min-height:40px;padding:6px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;background:var(--casebook-bg);color:var(--casebook-ink);border:1px solid var(--casebook-border);';
export const NOTES = ['Draft contract, section 4', 'Call with the client', 'Passport numbers'];
export const COMMON = ['123456', 'password', '123456789', 'qwerty', '12345678', '111111', 'sunshine1', 'iloveyou', 'abc123', 'letmein', 'monkey', 'dragon', 'football', 'welcome1', 'admin', 'princess', 'baseball', 'shadow', 'master', 'superman'];
export const WEAK = 'sunshine1';
const ROUNDS = 20000;
const enc = new TextEncoder();
const dec = new TextDecoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const importKey = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function seal(key, bytes) { const iv = random(12); return { iv, data: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes) }; }
const unseal = (key, box) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.iv }, key, box.data).catch(() => null);

async function keyFrom(secret, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const newCode = () => hex(random(16)).toUpperCase().match(/.{4}/g).join('-');
async function backup(raw, secret) { const salt = random(16); return { salt, box: await seal(await keyFrom(secret, salt), raw) }; }
async function restore(copy, secret) { const raw = await unseal(await keyFrom(secret, copy.salt), copy.box); return raw && importKey(raw); }

export async function newLaptop(withBackup) {
  const raw = random(32);
  const laptop = await importKey(raw);
  const server = { notes: await Promise.all(NOTES.map((n) => seal(laptop, enc.encode(n)))) };
  const code = newCode();
  if (withBackup) { server.backup = await backup(raw, code); server.weak = await backup(raw, WEAK); }
  const key = withBackup ? await restore(server.backup, code) : await importKey(random(32));
  const opened = await Promise.all(server.notes.map((n) => unseal(key, n)));
  return { server, code, opened: opened.map((o) => o && dec.decode(o)) };
}
export async function guess(copy) {
  for (let i = 0; i < COMMON.length; i++) if (await restore(copy, COMMON[i])) return i + 1;
  return 0;
}

function setup(vp, mode) {
  const fixed = mode === 'fixed';
  let state = null;
  vp.innerHTML = `
    <p style="margin:0;font-size:13px;">Three notes are encrypted on your laptop before they are uploaded. The server stores them and can't read them. ${fixed ? 'It also stores a copy of your key, locked with a recovery code that only you have.' : 'The key is in this browser and nowhere else.'} Then the laptop is stolen, and you sign in on a new one.</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;">
      <button type="button" data-run style="${BTN}font-weight:600;">Sign in on a new laptop</button>
      ${fixed ? `<button type="button" data-breach style="${BTN}" hidden>Steal the server's data</button>` : ''}
    </div>
    <div data-out role="status" style="margin-top:8px;font-size:13px;line-height:1.5;"></div>`;
  const out = vp.querySelector('[data-out]');
  const breach = vp.querySelector('[data-breach]');
  vp.querySelector('[data-run]').addEventListener('click', async () => {
    state = await newLaptop(fixed);
    const n = state.opened.filter(Boolean).length;
    out.innerHTML = `
      ${fixed ? `<p style="margin:0 0 6px;">Recovery code you printed: <code style="overflow-wrap:anywhere;">${state.code}</code></p>` : ''}
      <ul style="list-style:none;margin:0;padding:0;">${state.opened.map((text, i) => `<li style="padding:6px 0;border-top:1px solid var(--casebook-border);"><span style="color:${text ? OK : BAD};">${text || "Can't be decrypted"}</span><br><span style="font-size:12px;color:var(--casebook-ink-muted);">The server has</span> <code style="font-size:12px;overflow-wrap:anywhere;">${hex(state.server.notes[i].data).slice(0, 24)}…</code></li>`).join('')}</ul>
      <p style="margin:8px 0 0;">${fixed
        ? `<strong style="color:${OK};">${n} of ${NOTES.length} notes are back.</strong> The code unlocked the key, and the key opened the notes.`
        : `<strong style="color:${BAD};">${n} of ${NOTES.length} notes can be read.</strong> They are all still on the server. The key went with the laptop, and support can't help, because nobody else ever had it.`}</p>`;
    if (breach) breach.hidden = false;
  });
  breach?.addEventListener('click', async () => {
    const weak = await guess(state.server.weak);
    const strong = await guess(state.server.backup);
    out.innerHTML = `
      <p style="margin:0;">The thief has the three encrypted notes and the locked key, and tries ${COMMON.length} common passwords on it.</p>
      <p style="margin:8px 0 0;"><strong style="color:${strong ? BAD : OK};">Locked with the recovery code: ${COMMON.length} guesses, ${strong ? 'opened' : 'none worked'}.</strong> The code is 128 random bits, so a longer list won't help.</p>
      <p style="margin:8px 0 0;"><strong style="color:${BAD};">Locked with the password "${WEAK}" instead: opened on guess ${weak}.</strong> Guessing happens on the thief's computer, where no server can count the attempts.</p>`;
  });
}

export function initDemo(root) {
  wireToggleDemo(root, {
    renderBroken: (vp) => setup(vp, 'broken'),
    renderFixed: (vp) => setup(vp, 'fixed'),
  });
}
