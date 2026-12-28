---
title: "Design seat booking"
description: "Sell each seat once: holds that expire, conditional writes, payment that arrives late, queues at the on sale moment and reconciliation."
order: 12
checked: 2026-12-28
sources:
  - name: "PostgreSQL: SELECT and the locking clause"
    url: https://www.postgresql.org/docs/current/sql-select.html
  - name: "PostgreSQL: transaction isolation"
    url: https://www.postgresql.org/docs/current/transaction-iso.html
  - name: "Redis: EXPIRE"
    url: https://redis.io/docs/latest/commands/expire/
related:
  - system-design/payment-system
  - system-design/rate-limiter
  - backend/idempotency-keys
  - backend/locks-and-fencing
  - backend/transactions-and-isolation
---

## In brief

Booking is a small amount of data under fierce contention. One rule matters most: a seat is sold once. A person picks it, holds it for a few minutes while paying, and it goes back on sale if they do not finish.

## How it works

- **Model the states.** Free, held until a time, sold.
- **Change state with one conditional write.** An update that says "only if free or expired" lets the database choose the winner. Reading first and writing afterwards does not. A sold seat must never match: record sold in that same row and exclude it in the condition.
- **Expire holds by time.** Check the time in every condition, so correctness does not depend on a cleanup job running.
- **Confirm only your own live hold,** in the same kind of conditional write.
- **Make payment safe.** An idempotency key, and a plan for money that arrives after the hold ended: confirm before capturing, or refund.
- **Skip locked rows** when any seat will do, so buyers do not queue behind each other.
- **Protect the on sale moment.** A waiting room admits buyers at a rate the database can take.

Save this as `seats.mjs`.

```js
// Two people pick one seat. The store is simulated: each call takes one turn of the event loop.
const turn = () => new Promise((resolve) => setImmediate(resolve));

function createStore() {
  let seat = { holder: null, until: 0 };
  return {
    async read() { await turn(); return { ...seat }; },
    async write(holder, until) { await turn(); seat = { holder, until }; },
    // One step, as UPDATE ... WHERE holder IS NULL OR hold_until <= now would be.
    async holdIfFree(holder, now, ttl) {
      await turn();
      if (seat.holder && seat.until > now) return false;
      seat = { holder, until: now + ttl };
      return true;
    },
    async confirm(holder, now) {
      await turn();
      if (seat.holder !== holder || seat.until <= now) return false;
      seat = { holder, until: Infinity };
      return true;
    },
  };
}

async function checkThenWrite(store, who, now) {
  const seat = await store.read();
  if (seat.holder && seat.until > now) return false;
  await store.write(who, now + 600);
  return true;
}

const first = createStore();
console.log('check then write, ana and bo:', await Promise.all([checkThenWrite(first, 'ana', 0), checkThenWrite(first, 'bo', 0)]));
const store = createStore();
console.log('conditional write, ana and bo:', await Promise.all([store.holdIfFree('ana', 0, 600), store.holdIfFree('bo', 0, 600)]));
console.log('bo, after the hold has expired:', await store.holdIfFree('bo', 600, 600));
console.log('ana pays late:', await store.confirm('ana', 700));
console.log('bo pays:', await store.confirm('bo', 700));
```

It prints:

```text
check then write, ana and bo: [ true, true ]
conditional write, ana and bo: [ true, false ]
bo, after the hold has expired: true
ana pays late: false
bo pays: true
```



## Where it breaks in production

- **Check then write.** Both buyers in the sample are told yes.
- **A confirm that does not check the holder.** A late payment takes someone else's seat.
- **A cache used as the record.** Show availability from a cache, and decide from the database.
- **Hoarding.** Scripts hold many seats and never pay, so limit holds per account.
- **Clocks that differ** between servers. Compare against one clock, usually the database's.
- **A hold time that does not match the payment time limit.** Too short and payments arrive late. Too long and seats sit unsold.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Conditional update | Simple and correct | Contention on popular rows |
| Lock the row, then decide | Room for more rules | Locks held while you think |
| Holds in a memory store with expiry | Fast, expires by itself | A second source of truth to reconcile |
| Queue all requests for an event | No contention in the database | Latency and a queue to run |

## Interview questions

### Two users click the same seat at once. What happens? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Both send a hold request. The database applies one conditional update at a time, so one changes the row and the other changes none and is told the seat is taken. Nothing depends on timing in the application.

**Follow-ups**

- What isolation level do you assume?
- What does the loser see?

**Red flags**

- Read, then write
- A lock in one web server process

</details>

### Payment succeeds just after the hold expired. What now? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The confirm checks holder and expiry, so it fails. If money was only authorised, cancel it. If captured, refund and tell the user, or offer another seat. Better: extend the hold while a payment is in progress, with a limit.

**Follow-ups**

- How do you know the payment result?
- What if the webhook is late?

**Red flags**

- Selling the seat anyway
- No reconciliation

</details>

### A hundred thousand people arrive in one minute for ten thousand seats. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put a waiting room in front that admits at a set rate, serve the seat map from a cache that may be slightly stale, keep the sale path small, cap seats per account and shed load early. Decide what is fair and say it to users.

**Follow-ups**

- What do you load test?
- What fails first?

**Red flags**

- Just adding servers
- No admission control

</details>

## Practise

**Exercise.** In `seats.mjs`, delete `seat.holder !== holder || ` from `confirm`.

**Expected result.** Both "ana pays late" and "bo pays" print true: one seat, two successful payments.
