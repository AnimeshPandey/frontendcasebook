import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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
    assert.equal((await call('POST', '/auth/send', { body: JSON.stringify({ email: 'x'.repeat(300_000) }) })).status, 413);
  });
});

describe('api worker: when something fails', () => {
  it('answers JSON the site can read, and logs the error without the request', async () => {
    const logged = [];
    const log = console.error;
    console.error = (line) => logged.push(line);
    env.DB = { prepare: () => { throw new Error('D1 is down'); } };
    const res = await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    console.error = log;
    assert.equal(res.status, 500);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), SITE);
    assert.ok((await res.json()).error);
    assert.equal(logged.length, 1);
    assert.equal(JSON.parse(logged[0]).error, 'D1 is down');
    assert.ok(!logged[0].includes('a@b.co'));
  });

  it('stops reading a body once it is too large', async () => {
    let pulled = 0;
    const body = new ReadableStream({ pull(c) { pulled += 1; if (pulled > 1000) c.close(); else c.enqueue(new Uint8Array(64 * 1024).fill(32)); } });
    const res = await worker.fetch(new Request('https://api.frontendcasebook.com/auth/send', {
      method: 'POST', body, duplex: 'half', headers: { Origin: SITE, 'Content-Type': 'application/json' },
    }), env);
    assert.equal(res.status, 413);
    assert.ok(pulled < 10, `read ${pulled} chunks`);
  });

  it('keeps characters that are split across two chunks', async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ email: 'zoé@b.co' }));
    const cut = bytes.indexOf(0xc3) + 1;
    const body = new ReadableStream({ start(c) { c.enqueue(bytes.slice(0, cut)); c.enqueue(bytes.slice(cut)); c.close(); } });
    await worker.fetch(new Request('https://api.frontendcasebook.com/auth/send', {
      method: 'POST', body, duplex: 'half', headers: { Origin: SITE, 'Content-Type': 'application/json' },
    }), env);
    assert.deepEqual(env.mails[0].to, ['zoé@b.co']);
  });

  it('gives up on a mail service that never answers', async () => {
    let signal;
    globalThis.fetch = async (_url, init) => { signal = init.signal; return new Response('{}'); };
    await call('POST', '/auth/send', { body: { email: 'a@b.co' } });
    assert.ok(signal instanceof AbortSignal);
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

  it('holds the hourly limit when requests arrive together', async () => {
    const sent = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/auth/send', { body: { email: 'a@b.co' } })));
    assert.equal(sent.filter((r) => r.status === 200).length, 3);
    assert.equal(env.mails.length, 3);
  });

  it('counts an IPv6 network as one connection', async () => {
    const keys = new Set();
    env.SEND_LIMIT = { limit: async ({ key }) => { keys.add(key); return { success: false }; } };
    for (const ip of ['2001:db8:1:2:aaaa::1', '2001:db8:1:2:bbbb:1:2:3', '2001:db8:1:3::1', '2001:db8::1', '203.0.113.7', '203.0.113.8']) {
      await worker.fetch(new Request('https://api.frontendcasebook.com/auth/send', {
        method: 'POST', body: '{"email":"a@b.co"}', headers: { Origin: SITE, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      }), env);
    }
    assert.deepEqual([...keys], ['2001:db8:1:2', '2001:db8:1:3', '2001:db8:0:0', '203.0.113.7', '203.0.113.8']);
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
    const stays = await signIn('stays@b.co');
    for (const c of [cookie, stays]) await call('PUT', '/progress', { cookie: c, body: { progress: { casesStarted: ['a'] } } });
    assert.equal((await call('DELETE', '/me', { cookie })).status, 200);
    for (const table of ['users', 'sessions', 'login_tokens', 'progress']) {
      assert.ok(!JSON.stringify(rows(table)).includes('gone@b.co'));
      assert.equal(rows(table).length, 1, table);
    }
    assert.equal((await call('GET', '/me', { cookie })).status, 401);
  });
});

describe('api worker: progress', () => {
  let cookie;
  const put = async (body, as = cookie) => (await call('PUT', '/progress', { cookie: as, body })).json();
  beforeEach(async () => { cookie = await signIn(); });

  it('needs a session', async () => {
    assert.equal((await call('PUT', '/progress', { body: { progress: {} } })).status, 401);
    assert.equal(rows('progress').length, 0);
  });

  it('joins what two devices send and keeps accounts apart', async () => {
    const other = await signIn('other@b.co');
    await put({ progress: { casesCompleted: ['a'] } });
    const { epoch, progress } = await put({ progress: { casesCompleted: ['b'], tone: 'staff' } });
    assert.equal(epoch, 0);
    assert.deepEqual(progress.casesCompleted.sort(), ['a', 'b']);
    assert.ok(!('tone' in progress));
    assert.deepEqual((await put({ progress: {} }, other)).progress.casesCompleted, []);
  });

  it('survives a body with no progress in it', async () => {
    await put({ progress: { casesCompleted: ['a'] } });
    for (const progress of [undefined, null, 'x', 5, []]) {
      assert.deepEqual((await put({ progress })).progress.casesCompleted, ['a']);
    }
  });

  it('writes only when something changed', async () => {
    await put({ progress: { casesCompleted: ['a'] } });
    env.DB.raw.exec('UPDATE progress SET updated_at = 1');
    await put({ progress: { casesCompleted: ['a'] } });
    assert.equal(rows('progress')[0].updated_at, 1);
    await put({ progress: { casesCompleted: ['b'] } });
    assert.ok(rows('progress')[0].updated_at > 1);
  });

  it('a reset clears the account, and a device that missed it cannot bring the old progress back', async () => {
    const phone = await put({ progress: { casesCompleted: ['a'] } });
    const laptop = await put({ reset: true, progress: { casesStarted: ['b'] } });
    assert.deepEqual([laptop.progress.casesCompleted, laptop.progress.casesStarted], [[], ['b']]);
    const late = await put({ epoch: phone.epoch, progress: { casesCompleted: ['a'] } });
    assert.deepEqual([late.epoch, late.progress.casesCompleted, late.progress.casesStarted], [laptop.epoch, [], ['b']]);
    const fresh = await put({ progress: { casesCompleted: ['c'] } });
    assert.deepEqual(fresh.progress.casesCompleted, ['c'], 'a browser that just signed in keeps what it has');
  });

  it('holds 500 cases, twice the catalogue', async () => {
    const slugs = Array.from({ length: 500 }, (_, i) => `a-case-with-a-fairly-long-slug-${i}`);
    const progress = {
      casesStarted: slugs, casesCompleted: slugs, confettiSeenSlugs: slugs,
      caseProgress: Object.fromEntries(slugs.map((s) => [s, { chapter: 'references', pct: 0.123456789, at: Date.now(), completedAt: new Date().toISOString() }])),
    };
    assert.equal(Object.keys((await put({ progress })).progress.caseProgress).length, 500);
  });
});

describe('api worker: Pro grants', () => {
  const products = async (cookie) => (await (await call('GET', '/me', { cookie })).json()).entitlements;

  it("the README's commands give Pro to one account and take it back", async () => {
    const [reader, other] = [await signIn('reader@example.com'), await signIn('other@b.co')];
    const [grant, revoke] = [...readFileSync('workers/api/README.md', 'utf8').matchAll(/--command "([^"]+)"/g)].map((m) => m[1]);
    env.DB.raw.exec(grant);
    env.DB.raw.exec(grant);
    assert.deepEqual([await products(reader), await products(other)], [['pro'], []]);
    env.DB.raw.exec(revoke);
    assert.deepEqual(await products(reader), []);
  });

  it('counts a grant only between its start and its end', async () => {
    const cookie = await signIn();
    const [{ id }] = rows('users');
    const add = env.DB.raw.prepare("INSERT OR REPLACE INTO entitlements VALUES (?, 'pro', 'manual', NULL, ?, ?)");
    for (const [starts, ends, want] of [[-DAY, DAY, ['pro']], [DAY, null, []], [-2 * DAY, -DAY, []]]) {
      add.run(id, Date.now() + starts, ends && Date.now() + ends);
      assert.deepEqual(await products(cookie), want);
    }
  });
});
