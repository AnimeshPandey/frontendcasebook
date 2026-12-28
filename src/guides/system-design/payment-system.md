---
title: "Design a payment system"
description: "Take money once: idempotency keys, webhooks that repeat and arrive late, an order state machine, a ledger and reconciliation."
order: 9
checked: 2026-12-28
sources:
  - name: "Stripe API: idempotent requests"
    url: https://docs.stripe.com/api/idempotent_requests
  - name: "Stripe: webhooks"
    url: https://docs.stripe.com/webhooks
related:
  - backend/idempotency-keys
  - backend/webhooks-and-outbox
  - backend/sagas
  - backend/transactions-and-isolation
  - backend/audit-logs
---

## In brief

Your service talks to a payment provider over a network that fails, and hears back through webhooks that repeat and arrive late. The design goal is that money moves once and that you can prove what happened.

## How it works

- **Create your own record first.** Save the order and a payment attempt before calling the provider.
- **Send an idempotency key** made from that attempt. In version 1 of its API, Stripe saves the status code and body of the first request with a key once it starts to run, and a retry with the same key returns them, errors included.
- **Believe the webhook, not the browser.** The return page only tells you the customer came back. Verify the signature on each event.
- **Move state one way.** Each order has a status that only goes forward, so a late event cannot undo a newer one.
- **Write a ledger.** Each movement is two entries that add to zero. Never edit an entry: add a correcting one.
- **Reconcile.** Each day, compare your records with the provider's and raise every difference.

Save this as `events.mjs`.

```js
// Payment events arrive twice and out of order. The order only moves forward.
const rank = { created: 0, processing: 1, succeeded: 2, refunded: 3 };
const order = { id: 'o1', status: 'created' };
const seen = new Set();
const ledger = [];

function apply(event) {
  if (seen.has(event.id)) return 'duplicate, ignored';
  seen.add(event.id);
  if (rank[event.status] <= rank[order.status]) return `late, stays ${order.status}`;
  order.status = event.status;
  if (event.status === 'succeeded') ledger.push(['customer', -500], ['shop', 500]);
  return `now ${order.status}`;
}

for (const [id, status] of [['e2', 'succeeded'], ['e1', 'processing'], ['e2', 'succeeded']]) {
  console.log(id, status, '->', apply({ id, status }));
}
console.log('entries', ledger.length, 'sum', ledger.reduce((sum, [, amount]) => sum + amount, 0));
```

It prints:

```text
e2 succeeded -> now succeeded
e1 processing -> late, stays succeeded
e2 succeeded -> duplicate, ignored
entries 2 sum 0
```

The success event came first and the older one did not move the order back. The repeat was dropped by its id. In a database, the check and the change belong in one transaction.

## Where it breaks in production

- **A timeout on the charge.** You do not know whether it happened. Retry with the same key, never a new one.
- **A retry days later.** Stripe may remove a key once it is at least 24 hours old, and then treats it as new.
- **Events out of order.** Stripe does not promise delivery in the order events were made.
- **The same event twice.** Store the ids you have handled.
- **Money as floating point.** Store whole minor units, such as paise or cents, with the currency.
- **Card numbers on your server.** Use the provider's hosted fields so they never reach it.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Wait for the provider inside the request | Simple for the user | A slow provider holds your server, and you still need webhooks |
| Accept, then confirm later | Survives a slow provider | The page must show a pending state |
| Ledger entries | History you can audit and recompute | More rows and more thought than a balance column |
| One balance column | Fast reads | Cannot explain how it got there |

## Interview questions

### A customer clicks Pay twice. What happens? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Disable the button, but rely on the server: both clicks carry the same key or hit the same payment attempt, so one charge is made.

**Follow-ups**

- Why is disabling the button not enough?

**Red flags**

- Fixing it only in the browser

</details>

### The charge request timed out. What now? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The result is unknown. Keep the attempt as pending, retry with the same key, and let the webhook or a lookup settle it.

**Follow-ups**

- What do you show the user?

**Red flags**

- Treating a timeout as a decline
- Retrying with a fresh key

</details>

### How do you handle webhooks safely? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Verify the signature. Save the event, then answer quickly and process it from a queue. Apply changes so that order and repeats do not matter.

**Follow-ups**

- What if an event never arrives?

**Red flags**

- Assuming events arrive once and in order

</details>

### How would you find money that went missing? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A ledger that balances, plus daily reconciliation against the provider and the bank, with a queue of mismatches that a named person owns.

**Follow-ups**

- What do you alert on?

**Red flags**

- Trusting logs as the record of money

</details>

## Practise

**Exercise.** In `events.mjs`, delete the line that compares the ranks. Predict the second line of output before you run it.

**Expected result.** `e1 processing -> now processing`. The late event moves a paid order backwards. The third line is still `duplicate, ignored`.
