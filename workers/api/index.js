import { mergeProgress } from '../../lib/progress-merge.mjs';
import { mcp } from './mcp.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const TOKEN_TTL = 15 * MINUTE;
const SESSION_TTL = 30 * DAY;
const LINKS_PER_HOUR = 3;
const MAIL_TIMEOUT = 10_000;
const MAX_BODY = 256 * 1024;
const COOKIE = '__Host-cb_session';

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const randomId = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const hash = async (text) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
const fail = (status, error) => json({ error }, status);
const sessionCookie = (value, ttl = SESSION_TTL) =>
  ({ 'Set-Cookie': `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ttl / 1000}` });

async function readText(request) {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for await (const chunk of request.body || []) {
    size += chunk.byteLength;
    if (size > MAX_BODY) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

// One IPv6 connection owns a whole /64, so the limit counts the network.
function connectionKey(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return ip.includes(':') ? [...ip.split('::')[0].split(':'), '0', '0', '0'].slice(0, 4).join(':') : ip;
}

function sessionId(request) {
  const match = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([0-9a-f]{64})(?:;|$)`));
  return match ? match[1] : null;
}

async function currentUser(request, env) {
  const id = sessionId(request);
  if (!id) return null;
  const row = await env.DB.prepare(
    'SELECT u.id, u.email, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ? AND s.expires_at > ?',
  ).bind(await hash(id), Date.now()).first();
  return row && { id: row.id, email: row.email, expiresAt: row.expires_at, session: id };
}

async function profile(user, env) {
  const now = Date.now();
  const { results } = await env.DB.prepare(
    'SELECT DISTINCT product FROM entitlements WHERE user_id = ? AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?)',
  ).bind(user.id, now, now).all();
  return { email: user.email, entitlements: results.map((r) => r.product) };
}

function mailLink(env, email, token) {
  return fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(MAIL_TIMEOUT),
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Casey <casey@frontendcasebook.com>',
      to: [email],
      subject: 'Your Frontend Casebook sign-in link',
      html: `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;">
  <img src="${env.SITE_URL}/assets/casey/brand/status/email-header.png" width="600" height="200" alt="Casey" style="display:block;width:100%;max-width:360px;height:auto;margin-bottom:16px;border-radius:12px;" />
  <p>Click below to sign in to The Frontend Casebook:</p>
  <p><a href="${env.SITE_URL}/account/#token=${token}" style="background:#4E7A68;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;">Sign in to Casebook</a></p>
  <p style="color:#666;font-size:12px;">The link works once and expires in 15 minutes. If you didn't request this, ignore this email.</p>
</div>`,
    }),
  });
}

async function sendLink({ request, env, body }) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) return fail(400, 'Enter a valid email address.');

  const { success } = await env.SEND_LIMIT.limit({ key: connectionKey(request) });
  if (!success) return fail(429, 'Too many requests. Wait a minute, then try again.');

  const now = Date.now();
  await env.DB.prepare('DELETE FROM login_tokens WHERE created_at < ?').bind(now - HOUR).run();

  const token = randomId();
  const tokenHash = await hash(token);
  const added = await env.DB.prepare(
    'INSERT INTO login_tokens (token_hash, email, created_at, expires_at) SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM login_tokens WHERE email = ?) < ? RETURNING token_hash',
  ).bind(tokenHash, email, now, now + TOKEN_TTL, email, LINKS_PER_HOUR).first();
  if (!added) return fail(429, 'Too many sign-in links. Wait an hour, then try again.');

  const mailed = await mailLink(env, email, token).catch(() => null);
  if (!mailed || !mailed.ok) {
    await env.DB.prepare('DELETE FROM login_tokens WHERE token_hash = ?').bind(tokenHash).run();
    return fail(502, "Couldn't send the sign-in link. Try again.");
  }
  return json({ ok: true });
}

async function verifyLink({ env, body }) {
  const expired = () => fail(401, 'This link has expired or was already used. Request a new one.');
  if (typeof body.token !== 'string' || !/^[0-9a-f]{64}$/.test(body.token)) return expired();

  const now = Date.now();
  const used = await env.DB.prepare(
    'UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING email',
  ).bind(now, await hash(body.token), now).first();
  if (!used) return expired();

  await env.DB.prepare('INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING')
    .bind(crypto.randomUUID(), used.email, now).run();
  const user = await env.DB.prepare('SELECT id, email FROM users WHERE email = ?').bind(used.email).first();

  const session = randomId();
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now).run();
  await env.DB.prepare('INSERT INTO sessions (id_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(await hash(session), user.id, now + SESSION_TTL).run();
  return json(await profile(user, env), 200, sessionCookie(session));
}

async function signOut({ request, env }) {
  const id = sessionId(request);
  if (id) await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(await hash(id)).run();
  return json({ ok: true }, 200, sessionCookie('', 0));
}

async function getMe({ env, user }) {
  const now = Date.now();
  if (user.expiresAt - now > SESSION_TTL - DAY) return json(await profile(user, env));
  await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE id_hash = ?').bind(now + SESSION_TTL, await hash(user.session)).run();
  return json(await profile(user, env), 200, sessionCookie(user.session));
}

async function deleteMe({ env, user }) {
  await env.DB.prepare('DELETE FROM login_tokens WHERE email = ?').bind(user.email).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json({ ok: true }, 200, sessionCookie('', 0));
}

// Each reset starts a new epoch. A device still on the old one gets the reset instead of undoing it.
// ponytail: two writes at the same moment can drop one; every device resends its full copy, so the next sync repairs it.
async function putProgress({ env, user, body }) {
  const row = await env.DB.prepare('SELECT epoch, json FROM progress WHERE user_id = ?').bind(user.id).first();
  const reset = body.reset === true;
  const missedReset = row && !reset && body.epoch !== undefined && body.epoch !== row.epoch;
  const epoch = (row ? row.epoch : 0) + (reset ? 1 : 0);
  const progress = mergeProgress(missedReset ? null : body.progress, row && !reset ? JSON.parse(row.json) : null);
  const text = JSON.stringify(progress);
  if (!row || row.epoch !== epoch || row.json !== text) {
    await env.DB.prepare('INSERT OR REPLACE INTO progress (user_id, epoch, json, updated_at) VALUES (?, ?, ?, ?)')
      .bind(user.id, epoch, text, Date.now()).run();
  }
  return json({ epoch, progress });
}

const PUBLIC = { 'POST /auth/send': sendLink, 'POST /auth/verify': verifyLink, 'POST /auth/signout': signOut };
const SIGNED_IN = { 'GET /me': getMe, 'DELETE /me': deleteMe, 'PUT /progress': putProgress };

async function route(request, env) {
  const name = `${request.method} ${new URL(request.url).pathname}`;
  const handler = PUBLIC[name] || SIGNED_IN[name];
  if (!handler) return fail(404, 'Not found.');

  let body = {};
  if (request.method !== 'GET') {
    // A cross-site form can't send this pair, so it stops forged writes.
    const type = request.headers.get('Content-Type') || '';
    if (request.headers.get('Origin') !== env.SITE_URL || !type.startsWith('application/json')) return fail(403, 'Not allowed.');
    const text = await readText(request);
    if (text === null) return fail(413, 'Too large.');
    try { body = JSON.parse(text); } catch { body = null; }
    if (!body || typeof body !== 'object') return fail(400, 'Send JSON.');
  }

  const user = SIGNED_IN[name] ? await currentUser(request, env) : null;
  if (SIGNED_IN[name] && !user) return fail(401, 'Sign in first.');
  return handler({ request, env, body, user });
}

export default {
  async fetch(request, env) {
    const response = request.method === 'OPTIONS'
      ? new Response(null, {
        status: 204,
        headers: { 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Allow-Headers': 'Content-Type, Mcp-Protocol-Version', 'Access-Control-Max-Age': '86400' },
      })
      : await (new URL(request.url).pathname === '/mcp' ? mcp(request, env) : route(request, env)).catch((error) => {
        console.error(JSON.stringify({ path: new URL(request.url).pathname, error: error.message }));
        return fail(500, 'Something went wrong. Try again.');
      });
    response.headers.set('Access-Control-Allow-Origin', env.SITE_URL);
    response.headers.set('Access-Control-Allow-Credentials', 'true');
    return response;
  },
};
