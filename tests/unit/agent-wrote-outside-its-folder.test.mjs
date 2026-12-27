import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, link, readFile, rename, realpath, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { CALLS, tryWrite, ROOT } = await import('../../src/assets/js/demos/agent-wrote-outside-its-folder.js');

// the function the page shows is the function tested
const page = readFileSync(new URL('../../src/cases/agent-wrote-outside-its-folder/index.njk', import.meta.url), 'utf8');
const code = page.split('<pre class="case-code"><code>').find((part) => part.startsWith('import { lstat')).split('</code></pre>')[0];

async function disk() {
  const top = await realpath(await mkdtemp(path.join(tmpdir(), 'case-')));
  const root = path.join(top, 'site');
  const live = path.join(top, 'site-live');
  await mkdir(path.join(root, 'pages'), { recursive: true });
  await mkdir(path.join(live, 'assets'), { recursive: true });
  await symlink(path.join(live, 'assets'), path.join(root, 'shared'));
  await symlink(path.join(live, 'later.html'), path.join(root, 'later.html'));
  await writeFile(path.join(top, 'safe.mjs'), code);
  const { safeTarget } = await import(path.join(top, 'safe.mjs'));
  return { top, root, safeTarget, onDisk: (p) => p.replace('/work', top) };
}

test('the demo agrees with a real disk, for both checks', async (t) => {
  const d = await disk();
  t.after(() => rm(d.top, { recursive: true, force: true }));
  for (const { arg } of Object.values(CALLS)) {
    const checked = tryWrite(arg, true);
    const safe = await d.safeTarget(d.root, arg).catch(() => null);
    assert.equal(safe !== null, checked.allowed, `checked: ${arg}`);
    if (safe) assert.equal(safe, d.onDisk(checked.writes), arg);

    const naive = tryWrite(arg, false);
    const target = path.join(d.root, arg);
    assert.equal(target.startsWith(d.root), naive.allowed, `naive: ${arg}`);
    if (naive.allowed) {
      await writeFile(target, 'x'); // really write, then ask where it went
      assert.equal(await realpath(target), d.onDisk(naive.writes), `landed: ${arg}`);
      await rm(await realpath(target));
    }
  }
});

test('a naive check lets three of the five requests out of the folder', () => {
  const out = Object.values(CALLS).filter(({ arg }) => tryWrite(arg, false).outside);
  assert.deepEqual(out.map((c) => c.arg), ['../site-live/index.html', 'shared/logo.svg', 'later.html']);
  assert.ok(Object.values(CALLS).every(({ arg }) => !tryWrite(arg, true).outside));
  assert.equal(ROOT, '/work/site');
});

test('a string through a link and back up leaves the folder, the returned path does not', async (t) => {
  const d = await disk();
  t.after(() => rm(d.top, { recursive: true, force: true }));
  const raw = `${d.root}/shared/../index.html`;
  await writeFile(raw, 'x');
  assert.equal(await realpath(raw), path.join(d.top, 'site-live', 'index.html'));
  assert.equal(await d.safeTarget(d.root, 'shared/../index.html'), path.join(d.root, 'index.html'));
});

test('new files in new folders are allowed, the folder itself and absolute paths are not', async (t) => {
  const d = await disk();
  t.after(() => rm(d.top, { recursive: true, force: true }));
  assert.equal(await d.safeTarget(d.root, 'a/b/c.txt'), path.join(d.root, 'a/b/c.txt'));
  assert.equal(await d.safeTarget(d.root, '..notes'), path.join(d.root, '..notes'));
  for (const bad of ['.', '/etc/hosts', '..', 'pages/../../x']) await assert.rejects(d.safeTarget(d.root, bad), /outside/);
});

test('a hard link passes the check, and only a rename leaves the other file alone', async (t) => {
  const d = await disk();
  t.after(() => rm(d.top, { recursive: true, force: true }));
  const live = path.join(d.top, 'site-live', 'index.html');
  await writeFile(live, 'live');
  await link(live, path.join(d.root, 'hard.html'));
  const target = await d.safeTarget(d.root, 'hard.html');
  await writeFile(`${target}.new`, 'draft');
  await rename(`${target}.new`, target);
  assert.equal(await readFile(live, 'utf8'), 'live');
  await link(live, path.join(d.root, 'again.html'));
  await writeFile(await d.safeTarget(d.root, 'again.html'), 'draft');
  assert.equal(await readFile(live, 'utf8'), 'draft');
});
