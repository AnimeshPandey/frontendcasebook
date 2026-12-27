---
title: "Webhooks, queues and the outbox: delivering at least once"
description: "Verify a webhook, survive repeats and reordering, hand work to a queue, and publish events without losing them."
order: 4
checked: 2026-12-27
sources:
  - name: "Standard Webhooks specification"
    url: https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md
  - name: "Stripe documentation, Webhooks"
    url: https://docs.stripe.com/webhooks
  - name: "PostgreSQL documentation, SELECT (SKIP LOCKED)"
    url: https://www.postgresql.org/docs/current/sql-select.html
related: [backend/idempotency-keys, backend/transactions-and-isolation]
---

## In brief

A webhook is an HTTP request that another system sends to you when something happens. Think of it as an event listener across the internet: the sender cannot know whether your handler ran, so it sends again until it gets a success status.

That gives the rule for the whole topic. You will receive some events more than once, some late and some out of order.

## How it works

1. **Verify.** Anyone can call your URL. The sender signs each request with a shared secret, and you check the signature over the raw bytes and a recent timestamp.
2. **Store.** Save the event under its `webhook-id` header, which is not the id of the thing that changed. A repeat hits the primary key and is ignored.
3. **Answer.** Return a 2xx quickly. Stripe asks for this [before any complex logic](https://docs.stripe.com/webhooks).
4. **Work.** A worker picks up stored events and retries its own failures.

The signature below follows the [Standard Webhooks](https://github.com/standard-webhooks/standard-webhooks/blob/main/spec/standard-webhooks.md) scheme. Providers differ, so use their library when there is one. Save as `verify.mjs`:

```js
import { createHmac, timingSafeEqual } from 'node:crypto';

// The Standard Webhooks v1 scheme: HMAC-SHA256 over "id.timestamp.body".
export function sign(secret, id, timestamp, body) {
  const key = Buffer.from(String(secret).replace(/^whsec_/, ''), 'base64');
  // an unset or mistyped secret decodes to a tiny key that anyone can sign with
  if (key.length < 24) throw new Error('webhook secret is missing or too short');
  return 'v1,' + createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest('base64');
}

// body must be the bytes that arrived, before any JSON parsing.
// headers: Node's req.headers. From a Fetch Headers object, pass Object.fromEntries(headers).
export function verify(secret, headers, body, now = Date.now() / 1000) {
  const id = headers['webhook-id'];
  const timestamp = headers['webhook-timestamp'];
  const signatures = headers['webhook-signature'];
  if (!id || !timestamp || !signatures) return false;
  if (!(Math.abs(now - Number(timestamp)) <= 300)) return false; // also rejects "abc"
  const expected = Buffer.from(sign(secret, id, timestamp, body));
  return signatures.split(' ').some((signature) => {
    const given = Buffer.from(signature);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}
```

Save the inbox and the worker as `inbox.mjs`:

```js
// Receiving: store first, answer fast, work later. The primary key drops repeats.
export async function receive(pool, eventId, body) {
  const res = await pool.query(
    'INSERT INTO inbox (event_id, payload) VALUES ($1, $2) ON CONFLICT (event_id) DO NOTHING',
    [eventId, body.toString()], // text for the jsonb column, not the raw bytes
  );
  return res.rowCount === 1; // false: seen before. Answer 2xx either way.
}

// A worker takes one waiting event. It needs a connection of its own for the transaction,
// so pass a pg.Pool. SKIP LOCKED then lets many workers run without collisions.
export async function workOne(pool, handle) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(
      'SELECT event_id, payload FROM inbox WHERE done_at IS NULL ORDER BY received_at LIMIT 1 FOR UPDATE SKIP LOCKED',
    );
    if (rows.length) {
      await handle(rows[0], db); // writes made with db commit together with done_at
      await db.query('UPDATE inbox SET done_at = now() WHERE event_id = $1', [rows[0].event_id]);
    }
    await db.query('COMMIT');
    return rows[0]?.event_id ?? null;
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    db.release();
  }
}
```

And a test drive as `demo.mjs`. It needs the `pg` package and a throwaway database, and it drops a table called `inbox`:

```js
import pg from 'pg';
import { sign, verify } from './verify.mjs';
import { receive, workOne } from './inbox.mjs';

const secret = 'whsec_' + Buffer.from('a-demo-secret-of-enough-length!!').toString('base64');
const body = '{"type":"invoice.paid","id":"inv_1"}';
const now = Math.floor(Date.now() / 1000);
const headers = (ts, text = body) => ({ 'webhook-id': 'evt_1', 'webhook-timestamp': String(ts), 'webhook-signature': sign(secret, 'evt_1', ts, text) });

console.log('genuine        ', verify(secret, headers(now), body));
console.log('changed body   ', verify(secret, headers(now), body.replace('inv_1', 'inv_2')));
console.log('re-serialised  ', verify(secret, headers(now), JSON.stringify(JSON.parse(body), null, 1)));
console.log('ten minutes old', verify(secret, headers(now - 600), body));

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await pool.query('DROP TABLE IF EXISTS inbox; CREATE TABLE inbox (event_id text PRIMARY KEY, payload jsonb NOT NULL, received_at timestamptz NOT NULL DEFAULT clock_timestamp(), done_at timestamptz)');
console.log('first delivery ', await receive(pool, 'evt_1', body), '| again', await receive(pool, 'evt_1', body));
await receive(pool, 'evt_2', body);

// Two workers at the same moment take different events.
let release;
const gate = new Promise((resolve) => { release = resolve; });
const first = workOne(pool, () => gate);
await new Promise((resolve) => setTimeout(resolve, 100));
const second = await workOne(pool, async () => {});
release();
console.log('workers took   ', await first, second);

// A failure leaves the event waiting.
await receive(pool, 'evt_3', body);
await workOne(pool, async () => { throw new Error('downstream is down'); }).catch((e) => console.log('failed         ', e.message));
console.log('retried        ', await workOne(pool, async () => {}), '| then', await workOne(pool, async () => {}));
await pool.end();
```

`DATABASE_URL=postgres://user@localhost:5432/scratch node demo.mjs` prints:

```text
genuine         true
changed body    false
re-serialised   false
ten minutes old false
first delivery  true | again false
workers took    evt_1 evt_2
failed          downstream is down
retried         evt_3 | then null
```

The third line is the most common webhook bug: a framework parses the JSON, you turn it back into a string to verify it, the spacing differs and every signature fails.

## Where it breaks in production

### Events arrive out of order

Stripe [does not guarantee order](https://docs.stripe.com/webhooks). "Subscription updated" can arrive before "created". Treat an event as a hint that something changed and fetch the current object, or carry a version number and ignore older ones.

### One bad event blocks the queue

The worker above retries the oldest event for ever. Count attempts, wait longer each time, and after a limit move the event aside where a person can see it.

### The work was done but not marked

If `handle` calls another service and the process dies before `COMMIT`, the event runs again. Writes through `db` roll back together. Calls outside the database need an idempotency key.

### Sending has the same problem in reverse

You save an order and then publish "order created". If the process dies between the two, nobody hears about it; publish first and the save may fail. The **transactional outbox** writes both rows in one transaction:

```sql
BEGIN;
INSERT INTO orders (customer_id, total_cents) VALUES (42, 1999);
INSERT INTO outbox (topic, payload) VALUES ('order.created', '{"customer": 42, "total_cents": 1999}');
COMMIT;
```

A relay then reads the outbox, sends each row and marks it sent. It can crash after sending and before marking, so consumers still see repeats. That is what "at least once" means.

### The secret changes

To rotate without losing events, the sender signs with the old and new secrets for a while and sends both signatures. That is why `verify` checks a space-separated list.

## Trade-offs

| Where work waits | For | Against |
|---|---|---|
| A table in your database | One transaction with your data, easy to inspect | Polling, and load on the database |
| A message broker | Fan-out, high throughput | A second system, and the outbox is still needed |
| Nowhere: do it in the request | Simple | Timeouts cause retries, and retries repeat work |

## Interview questions

### How do you know a webhook really came from the provider? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check its signature with the shared secret over the raw body, compare in constant time and reject old timestamps. HTTPS protects the trip, not who sent it.

**Follow-ups**

- Why is checking the sender's IP address weaker?

**Red flags**

- Trusting a secret in the URL as the only check.

</details>

### Customers are sometimes credited twice. Where do you look? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At repeated deliveries and at the gap between doing the work and recording it. Store event ids under a unique constraint, do the credit and the mark in one transaction, and check whether the handler is slow enough to make the sender retry.

**Follow-ups**

- Two different event ids describe the same payment.

**Red flags**

- "Check if we have seen it, then insert": two requests can both pass the check.

</details>

### Design the intake for a partner who sends bursts of 50,000 events. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A thin receiver that verifies and stores, then answers. Workers with a concurrency limit that protects downstream systems, backoff, a dead letter place, alerts on the age of the oldest waiting event, and a way to replay.

**Follow-ups**

- Events for one account must run in order. (`SKIP LOCKED` alone will not do it: send each account to one worker, or lock the account first.)
- The partner was down for a day and sends everything at once.

**Red flags**

- Processing inside the request.
- No measure of how far behind the workers are.

</details>

### Is exactly-once delivery possible? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Over an unreliable network a sender cannot know whether a lost reply means lost work, so it either risks losing or repeating. Systems get exactly-once effects by delivering at least once and making the effect idempotent. A broker's exactly-once features hold inside its own boundary.

**Follow-ups**

- Where does your boundary end?

**Red flags**

- Naming a product as the whole answer.

</details>

## Practise

**Exercise.** Give the worker a limit: add `attempts` and `last_error` columns, and stop picking up an event after three failures.

**Expected result.** An event whose handler throws, or whose process dies, is tried three times and then skipped, while later events are processed. The count has to survive a crash, so commit the attempt, with a lease that expires, in its own transaction before `handle` runs. A savepoint would catch a thrown error but not a dead process.
