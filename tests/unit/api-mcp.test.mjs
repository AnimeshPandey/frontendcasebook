import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import worker from '../../workers/api/index.js';

const { caseHtml } = createRequire(import.meta.url)('../../lib/case-source.js');
const SITE = 'https://frontendcasebook.com';
const FILES = {
  '/data/cases.json': JSON.stringify({ version: 1, cases: [
    { slug: 'fetch-race-abort', title: 'Stale search results from racing fetches', track: 'async', url: `${SITE}/fetch-race-abort/`, publishedAt: null },
    { slug: 'closure-stale-state', title: 'The handler that reads old state', track: 'react', url: `${SITE}/closure-stale-state/`, publishedAt: null },
  ] }),
  '/fetch-race-abort/index.md': '# Stale search results from racing fetches\n',
  '/fetch-race-abort/': caseHtml('fetch-race-abort'),
};
let fetched;
const env = { SITE_URL: SITE };

beforeEach(() => {
  fetched = [];
  globalThis.fetch = async (url) => {
    const { pathname } = new URL(url);
    fetched.push(pathname);
    return pathname in FILES ? new Response(FILES[pathname]) : new Response('Not found', { status: 404 });
  };
});

const post = (body) => worker.fetch(new Request(`https://api.frontendcasebook.com/mcp`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body),
}), env);
const rpc = async (method, params) => (await post({ jsonrpc: '2.0', id: 1, method, params })).json();
const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;

describe('MCP endpoint', () => {
  it('answers initialize with its tools capability, from any origin', async () => {
    const r = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    assert.equal(r.result.protocolVersion, '2025-06-18');
    assert.deepEqual(r.result.capabilities, { tools: {} });
    assert.equal((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
  });

  it('lists three read-only tools', async () => {
    const { tools } = (await rpc('tools/list')).result;
    assert.deepEqual(tools.map((t) => t.name), ['search_cases', 'get_case', 'get_checks']);
    assert.ok(tools.every((t) => t.annotations.readOnlyHint));
  });

  it('searches the public case list', async () => {
    const r = await tool('search_cases', { query: 'Fetches async' });
    assert.deepEqual(JSON.parse(r.content[0].text).map((c) => c.slug), ['fetch-race-abort']);
  });

  it('reads a case and its checks', async () => {
    assert.match((await tool('get_case', { slug: 'fetch-race-abort' })).content[0].text, /^# Stale search/);
    const checks = JSON.parse((await tool('get_checks', { slug: 'fetch-race-abort' })).content[0].text);
    assert.equal(checks.length, 5);
    for (const c of checks) assert.ok(c.question && c.why && c.options.includes(c.answer));
  });

  it('refuses slugs that are not slugs before fetching anything', async () => {
    const r = await tool('get_case', { slug: '../admin' });
    assert.equal(r.isError, true);
    assert.deepEqual(fetched, []);
    assert.equal((await tool('get_checks', { slug: 'no-such-case' })).isError, true);
  });

  it('returns JSON-RPC errors for bad requests', async () => {
    assert.equal((await rpc('resources/list')).error.code, -32601);
    assert.equal((await rpc('tools/call', { name: 'delete_case', arguments: {} })).error.code, -32602);
    assert.equal((await rpc('tools/call', { name: 'get_case', arguments: { slug: 7 } })).error.code, -32602);
    assert.equal((await (await post('{nope')).json()).error.code, -32700);
    assert.equal((await post([{ jsonrpc: '2.0', id: 1, method: 'ping' }])).status, 400);
    assert.equal((await post('x'.repeat(70_000))).status, 413);
    assert.equal((await worker.fetch(new Request('https://api.frontendcasebook.com/mcp'), env)).status, 405);
  });
});
