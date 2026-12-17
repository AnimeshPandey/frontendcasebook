import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import worker from '../../workers/api/index.js';
import { createEnv } from '../helpers/api.mjs';

const SITE = 'https://frontendcasebook.com';
const MINUTE = 60_000;
const DAY = 86_400_000;
let env;

function call(method, path, { body, cookie, origin = SITE, type = 'application/json' } = {}) {
  const headers = { 'CF-Connecting-IP': '203.0.113.7' };
  if (origin) headers.Origin = origin;
  if (type) headers['Content-Type'] = type;
  if (cookie) headers.Cookie = cookie;
  const text = typeof body === 'string' ? body : method === 'GET' ? undefined : JSON.stringify(body ?? {});
  return worker.fetch(new Request(`https://api.frontendcasebook.com${path}`, { method, headers, body: text }), env);
}
const mailToken = () => env.mails.at(-1).html.match(/#token=([0-9a-f]{64})"/)[1];
const cookieOf = (res) => res.headers.get('Set-Cookie').split(';')[0];
async function signIn(email = 'reader@casebook.dev') {
  await call('POST', '/auth/send', { body: { email } });
  return cookieOf(await call('POST', '/auth/verify', { body: { token: mailToken() } }));
}
const rows = (table) => env.DB.raw.prepare(`SELECT * FROM ${table}`).all();

beforeEach(() => { env = createEnv(SITE); });

describe('api worker: requests it accepts', () => {
  it('answers a preflight for the site only, with credentials', async () => {
    const res = await call('OPTIONS', '/auth/send', { origin: 'https://evil.example' });
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), SITE);
    assert.equal(res.headers.get('Access-Control-Allow-Credentials'), 'true');
  });

  it('refuses a write from another origin, or without a JSON type', async () => {
    for (const bad of [{ origin: 'https://evil.example' }, { origin: null }, { type: 'text/plain' }]) {
      assert.equal((await call('POST', '/auth/send', { body: { email: 'a@b.co' }, ...bad })).status, 403);
    }
    assert.equal(env.mails.length, 0);
  });

  it('answers 404, 400 and 413 for unknown paths, broken JSON and oversized bodies', async () => {
    assert.equal((await call('GET', '/nope')).status, 404);
    assert.equal((await call('POST', '/auth/send', { body: '{' })).status, 400);
    assert.equal((await call('POST', '/auth/send', { body: 'null' })).status, 400);
    assert.equal((await call('POST', '/auth/send', { body: JSON.stringify({ email: 'x'.repeat(70_000) }) })).status, 413);
  });
});

describe('api worker: sign-in email', () => {
  it('links to the account page and an image that exists, from the site domain', async () => {
    const res = await call('POST', '/auth/send', { body: { email: ' Reader@Casebook.dev ' } });
    assert.deepEqual([res.status, await res.json()], [200, { ok: true }]);
    const [mail] = env.mails;
    assert.deepEqual(mail.to, ['reader@casebook.dev']);
    assert.match(mail.from, /<casey@frontendcasebook\.com>/);
    assert.match(mail.html, /href="https:\/\/frontendcasebook\.com\/account\/#token=[0-9a-f]{64}"/);
    const image = mail.html.match(/src="https:\/\/frontendcasebook\.com\/(assets\/[^"]+)"/)[1];
    assert.ok(existsSync(`src/${image}`), `${image} is not in the site`);
  });

  it('stores only a hash of the token', async () => {
    await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    assert.ok(!JSON.stringify(rows('login_tokens')).includes(mailToken()));
  });

  it('rejects an address that is not an email', async () => {
    for (const email of ['', 'nope', 'a@b', 42, null, `${'x'.repeat(250)}@b.co`]) {
      assert.equal((await call('POST', '/auth/send', { body: { email } })).status, 400);
    }
  });

  it('sends three links an hour to one address, then asks to wait', async () => {
    const send = (email) => call('POST', '/auth/send', { body: { email } });
    for (let i = 0; i < 3; i++) assert.equal((await send('a@b.co')).status, 200);
    assert.equal((await send('A@b.co')).status, 429);
    assert.equal((await send('other@b.co')).status, 200);
    assert.equal(env.mails.length, 4);
  });

  it('stops a flood from one connection before touching the database', async () => {
    env.SEND_LIMIT = { limit: async ({ key }) => ({ success: key !== '203.0.113.7' }) };
    assert.equal((await call('POST', '/auth/send', { body: { email: 'a@b.co' } })).status, 429);
    assert.equal(rows('login_tokens').length, 0);
  });

  it('does not count a link that could not be mailed', async () => {
    globalThis.fetch = async () => new Response('no', { status: 500 });
    assert.equal((await call('POST', '/auth/send', { body: { email: 'a@b.co' } })).status, 502);
    assert.equal(rows('login_tokens').length, 0);
  });
});

describe('api worker: sessions', () => {
  it('turns a link into a session in an HttpOnly, host-only cookie', async () => {
    await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    const res = await call('POST', '/auth/verify', { body: { token: mailToken() } });
    assert.deepEqual(await res.json(), { email: 'a@b.co', entitlements: [] });
    const cookie = res.headers.get('Set-Cookie');
    assert.match(cookie, /^__Host-cb_session=[0-9a-f]{64}; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000$/);
    assert.ok(!JSON.stringify(rows('sessions')).includes(cookie.match(/=([0-9a-f]{64})/)[1]), 'raw session id stored');
    const me = await call('GET', '/me', { cookie: cookieOf(res) });
    assert.deepEqual(await me.json(), { email: 'a@b.co', entitlements: [] });
  });

  it('lets a link work once, even when opened twice at the same moment', async () => {
    await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    const open = () => call('POST', '/auth/verify', { body: { token: mailToken() } });
    const statuses = (await Promise.all([open(), open()])).map((r) => r.status).sort();
    assert.deepEqual(statuses, [200, 401]);
  });

  it('refuses a link after 15 minutes, and anything that is not a token', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    t.mock.timers.tick(15 * MINUTE + 1);
    for (const token of [mailToken(), 'f'.repeat(64), '', null, { a: 1 }]) {
      assert.equal((await call('POST', '/auth/verify', { body: { token } })).status, 401);
    }
  });

  it('keeps one account for one address', async () => {
    await signIn('a@b.co');
    await signIn('A@B.co');
    assert.equal(rows('users').length, 1);
    assert.equal(rows('sessions').length, 2);
  });

  it('extends a session that is used and ends one left for 30 days', async (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    const cookie = await signIn();
    assert.equal((await call('GET', '/me', { cookie })).headers.get('Set-Cookie'), null);
    t.mock.timers.tick(20 * DAY);
    assert.ok((await call('GET', '/me', { cookie })).headers.get('Set-Cookie'));
    t.mock.timers.tick(20 * DAY);
    assert.equal((await call('GET', '/me', { cookie })).status, 200);
    t.mock.timers.tick(30 * DAY + 1);
    assert.equal((await call('GET', '/me', { cookie })).status, 401);
  });

  it('signs out this browser only', async () => {
    const [phone, laptop] = [await signIn(), await signIn()];
    const res = await call('POST', '/auth/signout', { cookie: phone });
    assert.match(res.headers.get('Set-Cookie'), /Max-Age=0/);
    assert.equal((await call('GET', '/me', { cookie: phone })).status, 401);
    assert.equal((await call('GET', '/me', { cookie: laptop })).status, 200);
  });

  it('answers 401 with no cookie or a made-up one', async () => {
    assert.equal((await call('GET', '/me')).status, 401);
    assert.equal((await call('GET', '/me', { cookie: `__Host-cb_session=${'a'.repeat(64)}` })).status, 401);
  });

  it('deletes the account and everything stored about it, and nobody else', async () => {
    const cookie = await signIn('gone@b.co');
    await signIn('stays@b.co');
    assert.equal((await call('DELETE', '/me', { cookie })).status, 200);
    for (const table of ['users', 'sessions', 'login_tokens']) {
      assert.ok(!JSON.stringify(rows(table)).includes('gone@b.co'));
      assert.equal(rows(table).length, 1, table);
    }
    assert.equal((await call('GET', '/me', { cookie })).status, 401);
  });
});
