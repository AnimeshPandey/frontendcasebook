import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/a-field-nobody-put-on-the-form.js');

const page = readFileSync(new URL('../../src/cases/a-field-nobody-put-on-the-form/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export (?:async )?function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code.replaceAll('&amp;', '&'))}`))[name];
};

const user = { name: 'Ivo', timezone: 'UTC', role: 'member', plan: 'free' };

test('the handler on the page lets the caller set any column', async () => {
  const update = await shown('updateProfileBroken');
  assert.equal(update(user, { role: 'admin' }).role, 'admin');
});

test('the fixed handler copies only allowed strings', async () => {
  const update = await shown('updateProfile');
  const body = JSON.parse('{"name":"Ivo K","timezone":7,"role":"admin","plan":"enterprise","__proto__":{"role":"admin"}}');
  assert.deepEqual(update(user, body), { ...user, name: 'Ivo K' });
  assert.deepEqual(update(user, null), user);
});

test('the demo matches: a block list still lets the plan through', () => {
  assert.deepEqual(play({ allow: false }).gained, ['role', 'plan']);
  assert.deepEqual(play({ allow: false, block: true }).gained, ['plan']);
  assert.deepEqual(play({ allow: true }).gained, []);
});
