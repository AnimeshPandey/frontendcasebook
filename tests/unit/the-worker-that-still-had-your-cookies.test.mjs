import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const demo = await import('../../src/assets/js/demos/the-worker-that-still-had-your-cookies.js');

const page = readFileSync(new URL('../../src/cases/the-worker-that-still-had-your-cookies/index.njk', import.meta.url), 'utf8');
const [onPage, framed] = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .map((m) => m[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

test('the framed runner on the page asks for scripts only and allows no network', async () => {
  const attributes = {};
  const frame = { setAttribute: (name, value) => { attributes[name] = value; }, contentWindow: {} };
  globalThis.document = { createElement: () => frame, body: { append() {} } };
  globalThis.addEventListener = () => {};
  const { run } = await load(framed);
  run('postMessage(1)', () => {});
  assert.deepEqual(attributes, { sandbox: 'allow-scripts' });
  assert.ok(frame.srcdoc.includes(`content="${demo.POLICY}"`), 'the demo and the page use one policy');
  assert.match(demo.POLICY, /^default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:$/);
  const relay = frame.srcdoc.match(/<script>([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(relay));
  assert.match(relay, /event\.source !== parent/);
});

test('both runners on the page parse, and the script the demo runs does too', () => {
  for (const code of [onPage, framed]) assert.doesNotThrow(() => new Function(code.replace(/^export /gm, '')));
  assert.doesNotThrow(() => new Function(demo.script('https://example.com/a?b="c"')));
  assert.match(demo.script('https://example.com/'), /mode: 'no-cors'/);
});

test('the report calls a run open when the request left or the note was read', () => {
  assert.equal(demo.report({ origin: 'https://x.test', request: 200, note: demo.NOTE }).open, true);
  const hidden = demo.report({ origin: 'null', request: 0, note: 'SecurityError' });
  assert.equal(hidden.open, true);
  assert.equal(hidden.rows[1][1], 'sent, answer hidden');
  const shut = demo.report({ origin: 'null', request: 'TypeError', note: 'SecurityError' });
  assert.equal(shut.open, false);
  assert.deepEqual(shut.rows.map(([, value]) => value), ['none of its own', 'blocked (TypeError)', 'blocked (SecurityError)']);
});
