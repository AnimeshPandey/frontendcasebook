import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-admin-who-was-still-an-admin.js');

const page = readFileSync(new URL('../../src/cases/the-admin-who-was-still-an-admin/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

function world(roleToday) {
  const removed = [];
  return {
    removed,
    verify: async () => ({ sub: 'meera', org: 'acme', role: 'admin' }),
    members: { roleOf: async (org, sub) => (org === 'acme' && sub === 'meera' ? roleToday : undefined) },
    projects: { remove: async (org, id) => removed.push(`${org}/${id}`) },
  };
}
const request = { token: 'signed', projectId: 7 };

test('the demo: a shorter life shrinks the window and a lookup closes it', () => {
  assert.equal(play({ lookUp: false }).deleted, 3);
  assert.equal(play({ lookUp: false, minutes: 5 }).deleted, 1);
  assert.equal(play({ lookUp: true }).deleted, 0);
  assert.equal(play({ lookUp: true, minutes: 5 }).deleted, 0);
});

test('the handler that trusts the token deletes for a removed admin', async () => {
  const deleteProject = await shown('deleteProject');
  const w = world('viewer');
  assert.equal(await deleteProject(request, w), 204);
  assert.deepEqual(w.removed, ['acme/7']);
});

test('the handler that looks the role up refuses them, and still serves an admin', async () => {
  const deleteProjectNow = await shown('deleteProjectNow');
  const viewer = world('viewer');
  assert.equal(await deleteProjectNow(request, viewer), 403);
  assert.deepEqual(viewer.removed, []);
  const gone = world(undefined);
  assert.equal(await deleteProjectNow(request, gone), 403);
  const admin = world('admin');
  assert.equal(await deleteProjectNow(request, admin), 204);
  assert.deepEqual(admin.removed, ['acme/7']);
});
