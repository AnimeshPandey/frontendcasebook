import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HEAD = '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0;font:16px/1.4 sans-serif}</style>';
const PAGES = {
  '/broken': `${HEAD}<style>.row{display:flex}.name{white-space:nowrap}</style><div class="row"><p class="name">Quarterly revenue for the northern region and its partners</p></div>`,
  '/clean': `${HEAD}<h1>A short title</h1>`,
  '/third': `${HEAD}<p>Never reached: the cost cap stops the run first.</p>`,
};

async function run(input) {
  const dir = mkdtempSync(join(tmpdir(), 'actor-'));
  const kv = join(dir, 'key_value_stores', 'default');
  mkdirSync(kv, { recursive: true });
  writeFileSync(join(kv, 'INPUT.json'), JSON.stringify(input));
  // Async, so this process's test server can answer the Actor's browser.
  const res = await promisify(execFile)(process.execPath, ['main.js'], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
    timeout: 120000,
    env: {
      ...process.env,
      APIFY_LOCAL_STORAGE_DIR: dir,
      CRAWLEE_STORAGE_DIR: dir,
      // Local test mode prices every event at $1, so a $2 cap allows two pages.
      ACTOR_TEST_PAY_PER_EVENT: 'true',
      ACTOR_MAX_TOTAL_CHARGE_USD: '2',
    },
  }).then((r) => ({ status: 0, ...r }), (e) => ({ status: e.code, stdout: e.stdout, stderr: e.stderr }));
  const items = (name) => {
    const d = join(dir, 'datasets', name);
    return readdirSync(d).filter((f) => /^\d+\.json$/.test(f)).sort().map((f) => JSON.parse(readFileSync(join(d, f), 'utf8')));
  };
  const failed = () => JSON.parse(readFileSync(join(kv, 'FAILED'), 'utf8'));
  return { res, items, failed };
}

test('charges one item per page checked, never a failed page, and stops at the cost cap', async () => {
  const server = createServer((req, res) => res.setHeader('content-type', 'text/html').end(PAGES[req.url] ?? 'not found')).listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const { res, items, failed } = await run({ startUrls: [{ url: `${base}/broken` }, { url: 'http://127.0.0.1:9/down' }, { url: `${base}/clean` }, { url: `${base}/third` }], widths: [320] });
    assert.equal(res.status, 0, res.stderr + res.stdout);
    const data = items('default');
    assert.deepEqual(data.map((d) => d.url), [`${base}/broken`, `${base}/clean`]);
    assert.ok(data[0].faults >= 1, JSON.stringify(data[0]));
    assert.equal(data[0].findings[0].case, undefined, 'no links off the platform');
    assert.equal(data[1].faults, 0);
    assert.deepEqual(failed().map((f) => f.url), ['http://127.0.0.1:9/down']);
    assert.deepEqual(items('charging-log').map((c) => c.eventName), ['apify-default-dataset-item', 'apify-default-dataset-item']);
  } finally {
    server.close();
  }
});

test('refuses bad input before opening a browser', async () => {
  const { res } = await run({ startUrls: [{ url: 'ftp://example.com' }], widths: [10] });
  assert.notEqual(res.status, 0);
  assert.match(res.stdout + res.stderr, /not an http or https address/);
  assert.match(res.stdout + res.stderr, /Widths must be whole numbers/);
});
