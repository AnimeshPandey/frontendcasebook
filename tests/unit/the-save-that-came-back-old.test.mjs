import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-save-that-came-back-old.js');

const page = readFileSync(new URL('../../src/cases/the-save-that-came-back-old/index.njk', import.meta.url), 'utf8');
const shown = async (first) => {
  const code = page.match(new RegExp(`<pre class="case-code"><code>(export async function ${first}\\([\\s\\S]*?)</code></pre>`))[1];
  return import(`data:text/javascript,${encodeURIComponent(code)}`);
};

// A primary and one replica that only catches up when told to.
function pair() {
  const row = { address: 'old', phone: '1' };
  const node = () => ({ row: { ...row }, at: 1 });
  const primary = node();
  const replica = node();
  return {
    primary: {
      update: async (id, changes) => { Object.assign(primary.row, changes); primary.at += 1; },
      read: async () => ({ ...primary.row }),
      position: async () => primary.at,
    },
    replica: {
      read: async () => ({ ...replica.row }),
      hasReplayed: async (position) => replica.at >= position,
    },
    catchUp: () => { replica.row = { ...primary.row }; replica.at = primary.at; },
    stored: () => primary.row,
  };
}

test('the demo loses the address only when the replica is behind and the page does not check', () => {
  assert.equal(play({ check: false }).stored, '4 Old Street');
  assert.equal(play({ check: true }).stored, '9 New Road');
  assert.equal(play({ check: false, behind: false }).stored, '9 New Road');
});

test('the broken code on the page writes the old address back', async () => {
  const { saveProfile, loadProfile } = await shown('saveProfile');
  const db = pair();
  await saveProfile(db, 1, { address: 'new', phone: '1' });
  const form = await loadProfile(db, 1);
  assert.equal(form.address, 'old');
  await saveProfile(db, 1, { ...form, phone: '2' });
  assert.equal(db.stored().address, 'old');
});

test('the fixed code reads the primary until the replica has the save', async () => {
  const { saveAndMark, loadFresh } = await shown('saveAndMark');
  const db = pair();
  const seen = await saveAndMark(db, 1, { address: 'new' });
  assert.equal((await loadFresh(db, 1, seen)).address, 'new');
  await saveAndMark(db, 1, { phone: '2' });
  assert.deepEqual(db.stored(), { address: 'new', phone: '2' });
  db.catchUp();
  db.primary.read = async () => assert.fail('a caught up replica should answer');
  assert.equal((await loadFresh(db, 1, seen)).address, 'new');
  assert.equal((await loadFresh(db, 1)).address, 'new');
});
