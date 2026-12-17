import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../../workers/api/index.js';

const MIGRATIONS = 'workers/api/migrations/';

/** Cloudflare D1's API over an in-memory SQLite with the real migrations applied. */
export function createD1() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync(MIGRATIONS).sort()) db.exec(readFileSync(MIGRATIONS + f, 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...a) => prepare(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: db.prepare(sql).run(...args) }),
  });
  return { prepare, raw: db };
}

/** Worker bindings; replaces global fetch, so `mails` collects what Resend would have been sent. */
export function createEnv(siteUrl) {
  const mails = [];
  globalThis.fetch = async (_url, init) => { mails.push(JSON.parse(init.body)); return new Response('{}'); };
  return {
    SITE_URL: siteUrl,
    RESEND_API_KEY: 'test',
    DB: createD1(),
    SEND_LIMIT: { limit: async () => ({ success: true }) },
    mails,
  };
}

/** Serves the worker over HTTP for the browser tests. */
export async function serveApi(siteUrl) {
  const env = createEnv(siteUrl);
  const server = createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const response = await worker.fetch(request, env);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { env, url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
