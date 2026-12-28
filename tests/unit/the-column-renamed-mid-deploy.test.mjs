import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-column-renamed-mid-deploy.js');

const page = readFileSync(new URL('../../src/cases/the-column-renamed-mid-deploy/index.njk', import.meta.url), 'utf8');
const shown = async (name) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export function ${name}\\([\\s\\S]*?)</code></pre>`))[1];
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`))[name];
};

test('a rename fails every old server, and a rollback brings the errors back', () => {
  assert.equal(play({ expand: false }).failed, 10);
  const back = play({ expand: false, rollback: true });
  assert.deepEqual(back.steps.map((s) => s.errors), [4, 3, 2, 3, 4]);
  assert.equal(back.failed, 16);
});

test('adding the column first fails nothing, forward or back', () => {
  assert.equal(play({ expand: true }).failed, 0);
  assert.equal(play({ expand: true, rollback: true }).failed, 0);
});

test('the code on the page: reading the new column too early returns a stale name', async () => {
  const writeBoth = await shown('writeBoth');
  const readOld = await shown('readOld');
  const readNew = await shown('readNew');
  const row = writeBoth({ id: 1 }, 'Ines');
  assert.equal(readOld(row), 'Ines');
  assert.equal(readNew(row), 'Ines');
  // A server still on the old code writes only the old column.
  const later = { ...row, name: 'Ines Vale' };
  assert.equal(readOld(later), 'Ines Vale');
  assert.equal(readNew(later), 'Ines', 'which is why the read moves last');
});
