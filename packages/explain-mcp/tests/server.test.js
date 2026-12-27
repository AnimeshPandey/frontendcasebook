import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const fx = (p) => fileURLToPath(new URL(`../../../tests/fixtures/tools/${p}`, import.meta.url));
const server = spawn(process.execPath, [fileURLToPath(new URL('../server.js', import.meta.url))], { stdio: ['pipe', 'pipe', 'inherit'] });
const waiting = new Map();
const lines = [];
createInterface({ input: server.stdout }).on('line', (line) => {
  lines.push(line);
  const msg = JSON.parse(line);
  waiting.get(msg.id)?.(msg);
});
let next = 0;
const rpc = (method, params) => new Promise((resolve) => {
  const id = ++next;
  waiting.set(id, resolve);
  server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
});
const call = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;

test.after(() => server.kill());

test('starts, lists seven read-only tools, and writes only JSON-RPC to stdout', async () => {
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.result.protocolVersion, '2025-06-18');
  assert.deepEqual(init.result.capabilities, { tools: {} });
  server.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);
  const { tools } = (await rpc('tools/list', {})).result;
  assert.deepEqual(tools.map((t) => t.name), ['explain_lighthouse', 'explain_axe', 'explain_har', 'explain_headers', 'explain_bundle', 'explain_trace', 'explain_error']);
  for (const t of tools) assert.deepEqual(t.annotations, { readOnlyHint: true, openWorldHint: false });
  assert.ok(lines.every((l) => JSON.parse(l).jsonrpc === '2.0'));
});

const meta = (version = '2026-07-28') => ({ 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} });

test('serves a 2026-07-28 client with no handshake', async () => {
  const found = (await rpc('server/discover', { _meta: meta() })).result;
  assert.equal(found.resultType, 'complete');
  assert.deepEqual(found.supportedVersions, ['2026-07-28']);
  assert.deepEqual(found.capabilities, { tools: {} });
  assert.equal(found._meta['io.modelcontextprotocol/serverInfo'].name, 'explain-mcp');
  const list = (await rpc('tools/list', { _meta: meta() })).result;
  assert.equal(list.tools.length, 7);
  assert.equal(list.cacheScope, 'public');
  assert.ok(list.ttlMs > 0);
  const out = (await rpc('tools/call', { _meta: meta(), name: 'explain_axe', arguments: { path: fx('axe-two-pages.json') } })).result;
  assert.equal(out.resultType, 'complete');
  assert.equal(out.structuredContent.kind, 'axe');
});

test('rejects a version it does not speak, a request with no capabilities and a removed method', async () => {
  const wrong = (await rpc('tools/list', { _meta: meta('1900-01-01') })).error;
  assert.equal(wrong.code, -32022);
  assert.deepEqual(wrong.data, { supported: ['2026-07-28'], requested: '1900-01-01' });
  const bare = (await rpc('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } })).error;
  assert.equal(bare.code, -32602);
  assert.equal((await rpc('ping', { _meta: meta() })).error.code, -32601);
});

test('offers its newest older version to a client that asks for an unknown one', async () => {
  const init = await rpc('initialize', { protocolVersion: '2030-01-01', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(init.result.protocolVersion, '2025-11-25');
});

const REPORTS = {
  explain_lighthouse: 'lighthouse-13.json',
  explain_axe: 'axe-two-pages.json',
  explain_har: 'shop.har',
  explain_headers: 'headers/weak-site.txt',
  explain_bundle: 'bundle/vite-visualizer.json',
  explain_trace: 'trace/shop-trace.json.gz',
};
for (const [tool, file] of Object.entries(REPORTS)) {
  test(`${tool} explains ${file} from a path, with case links`, async () => {
    const r = await call(tool, { path: fx(file) });
    assert.equal(r.isError, undefined, r.content[0].text);
    assert.ok(r.structuredContent.findings.length > 0);
    assert.match(r.content[0].text, /^Case: https:\/\/frontendcasebook\.com\/[a-z0-9-]+\/$/m);
  });
}

test('takes the report as text too', async () => {
  const r = await call('explain_axe', { text: readFileSync(fx('axe-two-pages.json'), 'utf8') });
  assert.equal(r.structuredContent.kind, 'axe');
  assert.ok(r.structuredContent.findings.length > 0);
});

test('bundle options reach the bundle guard', async () => {
  const r = await call('explain_bundle', { path: fx('bundle/webpack-stats.json'), budget_kb: 1000 });
  assert.equal(r.structuredContent.findings.find((f) => f.id === 'big-chunk'), undefined);
});

test('explain_error matches one message to its case and gives the other engines', async () => {
  const r = await call('explain_error', { text: "Uncaught (in promise) TypeError: error loading dynamically imported module: https://x.test/a.js" });
  const [f] = r.structuredContent.findings;
  assert.equal(f.case, 'https://frontendcasebook.com/deploy-skew-chunk-404/');
  assert.equal(f.engine, 'Firefox');
  assert.ok(f.also.length >= 1);
});

test('explain_error groups log lines', async () => {
  const r = await call('explain_error', { path: fx('client-errors.ndjson') });
  assert.equal(r.structuredContent.kind, 'logs');
  assert.ok(r.structuredContent.findings.length > 0);
});

test('an unknown message says no case covers it, without inventing one', async () => {
  const r = await call('explain_error', { text: 'Error: something only this app says' });
  assert.deepEqual(r.structuredContent.findings, []);
  assert.match(r.content[0].text, /No case matches/);
});

test('bad input is a tool error the model can read, not a crash', async () => {
  const bad = join(tmpdir(), `explain-mcp-${process.pid}.json.gz`);
  writeFileSync(bad, Buffer.from([0x1f, 0x8b, 0, 0, 1, 2, 3]));
  for (const [tool, args, msg] of [
    ['explain_axe', {}, /either text or path/],
    ['explain_axe', { text: 'x', path: 'y' }, /either text or path/],
    ['explain_axe', { path: '/no/such/file.json' }, /No file at/],
    ['explain_lighthouse', { path: fx('axe-two-pages.json') }, /looks like axe output.*explain_axe/],
    ['explain_trace', { path: bad }, /not valid gzip/],
  ]) {
    const r = await call(tool, args);
    assert.equal(r.isError, true, tool);
    assert.match(r.content[0].text, msg);
  }
  const ok = await call('explain_headers', { path: fx('headers/weak-site.txt') });
  assert.equal(ok.isError, undefined);
});

test('unknown tools and methods are JSON-RPC errors', async () => {
  assert.equal((await rpc('tools/call', { name: 'rm_rf', arguments: {} })).error.code, -32602);
  assert.equal((await rpc('resources/list', {})).error.code, -32601);
  assert.deepEqual((await rpc('ping', {})).result, {});
});

test('server.json names the same package and version as package.json', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const reg = JSON.parse(readFileSync(new URL('../server.json', import.meta.url), 'utf8'));
  assert.equal(reg.name, pkg.mcpName);
  assert.equal(reg.version, pkg.version);
  assert.ok(reg.description.length <= 100);
  assert.deepEqual(reg.packages.map((p) => [p.registryType, p.identifier, p.version]), [['npm', pkg.name, pkg.version]]);
});
