import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import https from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-fix-that-trusted-everyone.js');

const page = readFileSync(new URL('../../src/cases/the-fix-that-trusted-everyone/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

// A private authority, a server it signed, and a stranger's self signed server.
const dir = mkdtempSync(join(tmpdir(), 'tls-case-'));
const at = (name) => join(dir, name);
const openssl = (...args) => execFileSync('openssl', args, { cwd: dir, stdio: 'pipe' });
openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=Customer Root', '-keyout', 'ca.key', '-out', 'ca.pem');
openssl('req', '-newkey', 'rsa:2048', '-nodes', '-subj', '/CN=orders', '-keyout', 'server.key', '-out', 'server.csr');
writeFileSync(at('ext.cnf'), 'subjectAltName=IP:127.0.0.1\n');
openssl('x509', '-req', '-in', 'server.csr', '-CA', 'ca.pem', '-CAkey', 'ca.key', '-CAcreateserial', '-days', '2', '-extfile', 'ext.cnf', '-out', 'server.pem');
openssl('req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=orders', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', 'other.key', '-out', 'other.pem');

async function serve(t, name, body) {
  const server = https.createServer({ key: readFileSync(at(`${name}.key`)), cert: readFileSync(at(`${name}.pem`)) }, (req, res) => res.end(body));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  return `https://127.0.0.1:${server.address().port}/`;
}
const child = async (url, env) => {
  const code = `const https = require('node:https'); https.get(process.argv[1], { agent: false }, (r) => r.pipe(process.stdout)).on('error', (e) => process.stdout.write(e.code));`;
  const { stdout } = await promisify(execFile)(process.execPath, ['-e', code, url], { env: { ...process.env, ...env } });
  return stdout;
};

test('the demo: with the check off both rows are believed, with the authority added neither mistake happens', () => {
  assert.equal(play({ checksOff: true }).bad, 1);
  assert.equal(play({ checksOff: true, stranger: true }).bad, 2);
  assert.equal(play({ addCustomer: true }).bad, 0);
  assert.equal(play({ addCustomer: true, stranger: true }).bad, 0);
  assert.equal(play({}).rows[0].accepted, false); // the error that started it
});

test('the code on the page against real certificates', async (t) => {
  const good = await serve(t, 'server', 'orders');
  const stranger = await serve(t, 'other', 'forged');
  const broken = await load(blocks[0]);
  const safe = await load(blocks[1]);

  await assert.rejects(broken.get(good), { code: 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' });
  assert.equal(await broken.getOrders(good), 'orders');
  assert.equal(await broken.getOrders(stranger), 'forged');

  assert.equal(await safe.getOrdersSafely(good, at('ca.pem')), 'orders');
  await assert.rejects(safe.getOrdersSafely(stranger, at('ca.pem')), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' });
  // a wrong name is not repaired by trusting the authority
  await assert.rejects(safe.getOrdersSafely(good.replace('127.0.0.1', 'localhost'), at('ca.pem')), { code: 'ERR_TLS_CERT_ALTNAME_INVALID' });

  assert.throws(() => safe.assertTlsChecked({ NODE_TLS_REJECT_UNAUTHORIZED: '0' }));
  assert.doesNotThrow(() => safe.assertTlsChecked({}));
});

test('the environment variables named on the page', async (t) => {
  const good = await serve(t, 'server', 'orders');
  const stranger = await serve(t, 'other', 'forged');
  assert.equal(await child(good, {}), 'UNABLE_TO_VERIFY_LEAF_SIGNATURE');
  assert.equal(await child(good, { NODE_EXTRA_CA_CERTS: at('ca.pem') }), 'orders');
  assert.equal(await child(stranger, { NODE_EXTRA_CA_CERTS: at('ca.pem') }), 'DEPTH_ZERO_SELF_SIGNED_CERT');
  assert.equal(await child(stranger, { NODE_TLS_REJECT_UNAUTHORIZED: '0' }), 'forged');
});

test('the error names on the page', async (t) => {
  // a server that sends its authority along with its own certificate
  writeFileSync(at('chain.pem'), readFileSync(at('server.pem'), 'utf8') + readFileSync(at('ca.pem'), 'utf8'));
  writeFileSync(at('chain.key'), readFileSync(at('server.key')));
  const chained = await serve(t, 'chain', 'orders');
  assert.equal(await child(chained, {}), 'SELF_SIGNED_CERT_IN_CHAIN');
});

test('the openssl command on the page prints what the server sends', async (t) => {
  const good = await serve(t, 'server', 'orders');
  const port = new URL(good).port;
  const command = blocks[2].replaceAll('orders.internal:443', `127.0.0.1:${port}`).replace('</dev/null', '').trim().split(/\s+/);
  const run = promisify(execFile)(command[0], command.slice(1));
  run.child.stdin.end();
  const { stdout } = await run;
  assert.match(stdout, /BEGIN CERTIFICATE/);
});
