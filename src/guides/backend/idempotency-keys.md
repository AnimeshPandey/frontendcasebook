---
title: "Idempotency keys: safe retries on the server"
description: "Why a retried POST can charge twice, how an idempotency key stops it, what breaks under concurrency and timeouts, and how to explain it."
order: 1
exercise: idempotency-keys
checked: 2026-12-27
sources:
  - name: "RFC 9110, HTTP Semantics, section 9.2.2 Idempotent Methods"
    url: https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods
  - name: "IETF draft, The Idempotency-Key HTTP Header Field (version 09, a draft and not a standard)"
    url: https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
  - name: "Stripe API reference, Idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
  - name: "Amazon Builders' Library, Making retries safe with idempotent APIs"
    url: https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/
  - name: "Amazon, Timeouts, retries, and backoff with jitter"
    url: https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter
  - name: "PostgreSQL documentation, INSERT"
    url: https://www.postgresql.org/docs/current/sql-insert.html
cases: [idempotency-retry, fetch-race-abort]
related: [system-design/rate-limiter]
---

## In brief

A request times out. Did the server do the work? The client cannot know. If it sends a `POST` again and the first one succeeded, the customer pays twice.

An idempotent operation has the same effect whether it runs once or several times. HTTP defines [`PUT`, `DELETE` and the safe methods as idempotent](https://www.rfc-editor.org/rfc/rfc9110.html#name-idempotent-methods), and tells clients not to retry other methods automatically unless they know it is safe. An idempotency key is how a `POST` becomes safe: the client makes up a unique value for one intended action and sends it with every attempt. The server does the work once and answers every attempt from that record.

On the frontend you have disabled a submit button to stop double clicks. That helps the person, and does nothing about a retry from a proxy, a mobile network or your own error handler. The guarantee has to live on the server.

## How it works

The client creates the key when the action is decided, for example when the customer confirms the payment, and reuses it for every retry of that action. A new action, including the same button after the cart changed, gets a new key. A random UUID is the usual choice.

The server, for each request:

1. Rejects a request that can never succeed, such as a body that does not parse, before recording anything. Then looks up the key, scoped to the caller, so one user can never read another's stored response.
2. If it is new, records it **before** doing the work.
3. Does the work, then stores the status and body.
4. If the key is already there and finished, returns the stored response. If it is still running, returns `409`. If the request body differs from the first one, returns `422`.

The `409` and `422` choices follow the [IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/) for the `Idempotency-Key` header. It is still a draft. It defines the header value as a quoted string, while [Stripe's API](https://docs.stripe.com/api/idempotent_requests) shows the key without quotes. Document what yours accepts.

Save this as `idempotency.mjs`:

```js
import { createHash } from 'node:crypto';

export function createPayments({ charge }) {
  const records = new Map(); // in production this is a database table
  const sha256 = (s) => createHash('sha256').update(s).digest('hex');
  const pending = { status: 409, body: { error: 'No final result for this key yet' } };

  return async function pay({ userId, key, rawBody }) {
    if (!key) return { status: 400, body: { error: 'Send an Idempotency-Key' } };
    let order;
    try {
      order = JSON.parse(rawBody); // validate before claiming, or a bad request locks the key
    } catch {
      return { status: 400, body: { error: 'Send valid JSON' } };
    }
    const id = JSON.stringify([userId, key]); // scoped to the caller, and two pairs cannot collide
    const print = sha256(rawBody);

    const seen = records.get(id);
    if (seen) {
      if (seen.print !== print) return { status: 422, body: { error: 'This key was used with a different request' } };
      return seen.response ?? pending;
    }

    const record = { print, response: null };
    records.set(id, record); // claim the key before the first await

    try {
      record.response = { status: 201, body: await charge(order, { idempotencyKey: id }) };
    } catch (error) {
      if (error.neverSent) {
        records.delete(id); // nothing happened, so a retry may try again
        return { status: 503, body: { error: 'Try again' } };
      }
      // A timeout or anything unexpected: the charge may exist. Keep the claim and reconcile.
      if (!error.declined) return pending;
      record.response = { status: 402, body: { error: 'Card declined' } }; // a final answer, so store it
    }
    return record.response;
  };
}
```

## Where it breaks in production

### Two attempts arrive together

The obvious version looks the key up, does the work, then saves the result. While the first request is waiting on the payment, the second one looks, finds nothing and charges again. Run this as `demo.mjs`:

```js
import { createPayments } from './idempotency.mjs';

let charges = 0;
const slowCharge = async ({ amount }) => {
  await new Promise((r) => setTimeout(r, 20));
  charges += 1;
  return { id: `ch_${charges}`, amount };
};

const cache = new Map();
async function checkThenWrite(key, body) {
  if (cache.has(key)) return cache.get(key);
  const receipt = await slowCharge(body);
  cache.set(key, receipt);
  return receipt;
}
await Promise.all([checkThenWrite('k1', { amount: 500 }), checkThenWrite('k1', { amount: 500 })]);
console.log('check, then write:  2 requests,', charges, 'charges');

charges = 0;
const pay = createPayments({ charge: slowCharge });
const request = { userId: 7, key: 'k2', rawBody: '{"amount":500}' };
const [a, b] = await Promise.all([pay(request), pay(request)]);
const later = await pay(request);
const changed = await pay({ ...request, rawBody: '{"amount":900}' });
console.log('claim first:        3 requests,', charges, 'charge');
console.log('statuses:', a.status, b.status, later.status, changed.status);
```

```text
check, then write:  2 requests, 2 charges
claim first:        3 requests, 1 charge
statuses: 201 409 201 422
```

With more than one server, an in-memory map is not enough. Let the database decide who got there first, with a unique key:

```sql
CREATE TABLE idempotency_keys (
  user_id     bigint      NOT NULL,
  key         text        NOT NULL,
  fingerprint text        NOT NULL,
  status      int,          -- NULL while the first request is running
  response    jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

INSERT INTO idempotency_keys (user_id, key, fingerprint)
VALUES (7, '8e03978e', 'ab12')
ON CONFLICT DO NOTHING
RETURNING key;  -- one row: you own it. No row: someone was here first.
```

`ON CONFLICT DO NOTHING` skips the insert instead of raising an error when the [unique constraint](https://www.postgresql.org/docs/current/sql-insert.html) is hit. A second insert can also wait while the first transaction is still open. That suits work that shares the transaction. Before a slow call to another service, commit the claim first, so a duplicate gets its `409` at once.

### The record and the work can disagree

If the work is a write to the same database, put the claim, the write and the stored response in one transaction. Amazon's guidance is that [recording the token and making the change must be atomic](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/), or you can end up with one without the other.

A call to another company's API cannot join your transaction, so the claim has to be committed on its own, and a crash can leave it pending. Three habits cover the gap. Pass an idempotency key downstream too, so repeating that call is safe. Treat a timeout as unknown: keep the claim. And run a job that finds old pending records, asks the provider what happened and settles them.

### The same key, a different request

A client bug reuses one key for two amounts. Returning the first response would hide the second purchase. Store a fingerprint of the request and reject a mismatch. Stripe [compares the parameters](https://docs.stripe.com/api/idempotent_requests) and errors, and Amazon returns a validation error for the same reason.

### Keys expire

Records cannot be kept forever. Stripe's v1 API removes keys once they are at least 24 hours old, and a reused key after that counts as new. Publish your window, and make sure every client gives up retrying well inside it.

### Errors need a decision

Stripe's v1 stores the result of the first request that began executing, `500` errors included, so a retry gets the same error back. Requests that fail validation are not stored. The sample above follows the same line: a body that does not parse claims nothing, and a declined card is stored as the final answer. Decide which of your failures are safe to run again, and write it in your API docs.

## Trade-offs

| Choice | For | Against |
|---|---|---|
| Client key in a header | States intent; identical requests can still be two purchases | Every client must generate and keep it |
| Key derived from the body | Nothing for the client to do | Treats two deliberate identical orders as one |
| Reject a concurrent duplicate with `409` | Simple, no held connections | The client must wait and retry |
| Make the duplicate wait for the first | The client gets the answer directly | Ties up a connection, needs timeouts |
| Store in the main database | Same transaction as the work | Extra writes on your primary database |
| Store in a cache | Fast, expiry built in | Can lose a record, and then the work runs twice |

Retries have a cost even when they are safe. Amazon pairs idempotency with [capped exponential backoff and jitter](https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter), and limits retries with a token bucket so a struggling service is not buried.

## Interview questions

### Which HTTP methods are idempotent, and why does it matter? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `GET`, `HEAD`, `OPTIONS` and `TRACE` are safe and so idempotent; `PUT` and `DELETE` are idempotent too. `POST` and `PATCH` are not guaranteed to be. It matters because a lost response can be retried automatically only when repeating has the same effect.

**Follow-ups**

- A second `DELETE` returns `404`. Is it still idempotent?
- How would you make a `POST` safe?

**Red flags**

- "Idempotent means it returns the same response." It is about the effect on the server.
- Retrying every failed request the same way.

</details>

### Design the server side of "pay once", even with retries. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A client key per intended payment; a table with a unique index on caller and key; insert first, then work, then store the response; `409` while in flight; `422` when the body differs; an expiry. Then name the hard case: the provider call timed out.

**Follow-ups**

- Two requests arrive in the same millisecond on two servers. What decides?
- What do you store besides the key?

**Red flags**

- Select, then insert, with nothing making it atomic.
- A key that is global rather than scoped to the caller.

</details>

### The call to the payment provider timed out. What does your API do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The outcome is unknown, so do not release the key and do not report failure. Keep the record pending, ask the provider by your reference or retry with the same downstream key, and settle it. Tell the client it is pending and where to check. A background job sweeps records that stay pending.

**Follow-ups**

- The provider has no idempotency and no lookup. What now?
- How long may a record stay pending before a person looks?

**Red flags**

- Deleting the record on any exception.
- "The timeout means it failed."

</details>

### How would you offer idempotency to every team in the company? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A shared library or gateway step with one contract: header name, scope, fingerprint rule, status codes and retention. Be honest about what a gateway cannot do: it can replay responses, but only the service can tie the key to its own transaction. Ship it with a test that fires duplicates in parallel, and metrics for replays, conflicts and stuck records.

**Follow-ups**

- What breaks when the request crosses regions?
- How do you migrate clients that send no key?

**Red flags**

- Promising exactly once delivery from a header.
- No answer for how the feature is tested.

</details>

## Practise

**Exercise.** Change the `catch` block so that any error deletes the record. Then make `slowCharge` throw after it has counted the charge, as a timeout would, and send the request twice.

**Expected result.** Two charges for one key. Put the block back: the second call now returns `409` and the count stays at one. Then add the sweep that settles a pending record by asking a fake provider what happened.

### Write it in the page

**Answer every retry.** Write `answers(events)`. Events are `{ type: 'start', user, key, body }` when a request arrives and `{ type: 'finish', user, key, response }` when the work for it ends. For each `start`, in order, return `'run'` for a new key, `422` for a known key with a different body, `409` while the first request is still running, and the stored response after that. A different body gets `422` even while the first is running. Bodies and responses are strings. A key belongs to its user.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function answers(events) {
  const records = new Map();
  const out = [];
  for (const { type, user, key, body, response } of events) {
    // Joining the two as plain text would let one user's key collide with another's.
    const id = JSON.stringify([user, key]);
    const record = records.get(id);
    if (type === 'finish') {
      record.response = response;
    } else if (!record) {
      records.set(id, { body });
      out.push('run');
    } else if (record.body !== body) {
      out.push(422);
    } else {
      out.push(record.response ?? 409);
    }
  }
  return out;
}
```

</details>
