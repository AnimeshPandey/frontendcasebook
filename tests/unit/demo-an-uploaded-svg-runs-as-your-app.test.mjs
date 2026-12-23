import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { run, tally, serve, open, site, FILES } = await import('../../src/assets/js/demos/an-uploaded-svg-runs-as-your-app.js');
const t = (host) => tally(run(host));

test('on the app origin with uploaded types, 3 of 3 guest files run as the app and 4 of 4 previews show', () => {
  assert.deepEqual(t(null), { bad: 3, ran: 3, asApp: 3, forged: 0, read: 0, files: 4, previews: 4 });
});

test('one origin per file: the export link still runs one script, which reaches nothing', () => {
  assert.deepEqual(t('perFile'), { bad: 3, ran: 1, asApp: 0, forged: 0, read: 0, files: 4, previews: 4 });
});

test('a shared origin reads id-scan.jpg, a subdomain also forges, the app origin runs as the app', () => {
  assert.equal(t('shared').read, 1);
  assert.equal(t('shared').forged, 0);
  assert.deepEqual([t('subdomain').forged, t('subdomain').read], [1, 1]);
  assert.deepEqual([t('app').asApp, t('app').previews], [1, 3]);
  assert.deepEqual(run('shared')[0].read, ['id-scan.jpg']);
});

test('logo.png gets its type from the extension and shows as a broken image', () => {
  const logo = FILES.find((f) => f.name === 'logo.png');
  const res = serve(logo, 'perFile');
  assert.equal(res.headers['Content-Type'], 'image/png');
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.deepEqual(open(logo, res), { shown: 'broken image', ran: false });
  assert.equal(open(logo, serve(logo, null)).ran, true);
  assert.equal(site('https://files.example.com'), site('https://app.example.com'));
});
