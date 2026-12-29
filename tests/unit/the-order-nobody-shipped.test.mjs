import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

globalThis.window ??= { matchMedia: () => ({ matches: false }) };
const { play } = await import('../../src/assets/js/demos/the-order-nobody-shipped.js');

const page = readFileSync(new URL('../../src/cases/the-order-nobody-shipped/index.njk', import.meta.url), 'utf8');
const blocks = [...page.matchAll(/<pre class="case-code"><code>([\s\S]*?)<\/code><\/pre>/g)].map((m) => m[1]);
const load = (code) => import(`data:text/javascript,${encodeURIComponent(code)}`);

function database(idColumn = 'INTEGER PRIMARY KEY AUTOINCREMENT') {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE orders (id INTEGER PRIMARY KEY, total INTEGER NOT NULL);
    CREATE TABLE outbox (id ${idColumn}, topic TEXT NOT NULL, payload TEXT NOT NULL, sent INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE handled (message_id INTEGER PRIMARY KEY);
    CREATE TABLE shipments (order_id INTEGER NOT NULL);`);
  return db;
}
const count = (db, table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
const dies = { publish: async () => { throw new Error('process stopped'); } };
const recorder = () => {
  const sent = [];
  return { sent, publish: async (topic, message) => { sent.push({ topic, ...message }); } };
};

test('the demo: only publishing directly loses the order', () => {
  assert.equal(play({ outbox: false, crash: true }).told, false);
  assert.equal(play({ outbox: false, crash: false }).told, true);
  assert.equal(play({ outbox: true, crash: true }).told, true);
});

test('publishing after the save leaves an order and nothing to send', async () => {
  const { placeOrder } = await load(blocks[0]);
  const db = database();
  await assert.rejects(placeOrder(db, dies, { id: 41, total: 900 }));
  assert.equal(count(db, 'orders'), 1);
  assert.equal(count(db, 'outbox'), 0);
});

test('the outbox survives the crash and the order and event commit together', async () => {
  const { placeOrder, relay } = await load(blocks[1]);
  const db = database();
  placeOrder(db, { id: 41, total: 900 });
  await assert.rejects(relay(db, dies));
  const bus = recorder();
  await relay(db, bus);
  assert.deepEqual(bus.sent, [{ topic: 'order.placed', id: 41, messageId: 1 }]);
  await relay(db, bus);
  assert.equal(bus.sent.length, 1);

  db.exec('DROP TABLE outbox');
  assert.throws(() => placeOrder(db, { id: 42, total: 1 }));
  assert.equal(count(db, 'orders'), 1); // the order did not stay without its event
});

test('a repeat ships once, and a failed handler can be retried', async () => {
  const { onOrderPlaced } = await load(blocks[2]);
  const db = database();
  onOrderPlaced(db, { id: 41, messageId: 1 });
  onOrderPlaced(db, { id: 41, messageId: 1 });
  assert.equal(count(db, 'shipments'), 1);

  db.exec('ALTER TABLE shipments RENAME TO gone');
  assert.throws(() => onOrderPlaced(db, { id: 42, messageId: 2 }));
  db.exec('ALTER TABLE gone RENAME TO shipments');
  onOrderPlaced(db, { id: 42, messageId: 2 });
  assert.equal(count(db, 'shipments'), 2);
});

test('a reused id makes the consumer ignore a new order', async () => {
  const { placeOrder, relay } = await load(blocks[1]);
  const { onOrderPlaced } = await load(blocks[2]);
  for (const [idColumn, shipped] of [['INTEGER PRIMARY KEY', 1], ['INTEGER PRIMARY KEY AUTOINCREMENT', 2]]) {
    const db = database(idColumn);
    const bus = { publish: async (topic, message) => onOrderPlaced(db, message) };
    placeOrder(db, { id: 41, total: 900 });
    await relay(db, bus);
    db.exec('DELETE FROM outbox WHERE sent = 1'); // the scheduled clean up
    placeOrder(db, { id: 42, total: 900 });
    await relay(db, bus);
    assert.equal(count(db, 'shipments'), shipped, idColumn);
  }
});
