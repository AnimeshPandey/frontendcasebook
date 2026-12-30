import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-newer-address-that-lost.js');

const page = readFileSync(new URL('../../src/cases/the-newer-address-that-lost/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)]
  .map((match) => match[1].replaceAll('&lt;', '<').replaceAll('&gt;', '>'));
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

function profile() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE profile (user_id TEXT, address TEXT, updated_at INTEGER, version INTEGER)');
  db.exec("INSERT INTO profile VALUES ('noor', 'old', 0, 1)");
  return db;
}
const stored = (db) => db.prepare('SELECT address FROM profile').get().address;

test('the demo loses the flat number only when server A is ahead and no version is checked', () => {
  assert.equal(play({ check: false }).stored, '12 Elm Road');
  assert.equal(play({ check: false, ahead: false }).stored, 'Flat 3, 12 Elm Road');
  assert.equal(play({ check: true }).stored, 'Flat 3, 12 Elm Road');
});

test('the lost save is answered Saved, and a stale page is told it was not', () => {
  assert.deepEqual(play({ check: false }).replies, ['Saved', 'Saved']);
  const stale = play({ check: true, stale: true });
  assert.equal(stale.stored, '12 Elm Road');
  assert.match(stale.replies[1], /Not saved/);
});

test('the first code on the page answers 200 and keeps the older write when the stamps cross', async () => {
  const { saveAddress } = await load(blocks[0]);
  const db = profile();
  assert.equal(saveAddress(db, 'noor', 'first', 3000).status, 200);
  assert.equal(saveAddress(db, 'noor', 'second', 2000).status, 200);
  assert.equal(stored(db), 'first');
});

test('the second code on the page follows versions, and refuses a stale one', async () => {
  const { saveAddress } = await load(blocks[1]);
  const db = profile();
  const first = saveAddress(db, 'noor', 'first', 1);
  assert.equal(saveAddress(db, 'noor', 'second', first.version).status, 200);
  assert.equal(saveAddress(db, 'noor', 'third', 1).status, 409);
  assert.equal(stored(db), 'second');
});
