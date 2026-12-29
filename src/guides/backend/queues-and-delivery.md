---
title: Queues and delivery guarantees
description: "Why a job runs twice, what a visibility timeout does, where poison messages go and how to make repeated delivery harmless."
order: 18
exercise: queues-and-delivery
checked: 2026-12-27
sources:
  - name: "Amazon SQS: Visibility timeout"
    url: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
  - name: "Amazon SQS: Dead letter queues"
    url: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html
  - name: "Amazon SQS: Message quotas"
    url: https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/quotas-messages.html
  - name: "Apache Kafka 4.3: Design"
    url: https://kafka.apache.org/43/design/design/
related:
  - backend/webhooks-and-outbox
  - backend/idempotency-keys
  - backend/timeouts-retries-and-breakers
---

## In brief

A queue lets work happen later and survive a restart. Most queues promise delivery at least once, so your handler will sometimes see the same message again. Design for that and most queue bugs disappear.

## How it works

A producer sends a message. A consumer takes it, does the work and acknowledges it. If the acknowledgement does not arrive, the message is delivered again.

In Amazon SQS, receiving a message hides it for the visibility timeout, 30 seconds by default. Delete it before then or another consumer can take it. A standard queue can also deliver a message twice inside that time. For long work, extend the timeout while you work. In Kafka, a consumer records its position: record before processing and a crash loses messages, record after and a crash repeats them.

Save this as `queue.mjs`:

```js
// A small model of a queue with a visibility timeout, to show a second delivery.
export function createQueue(visibility) {
  const messages = [];
  return {
    send: (body) => messages.push({ body, visibleAt: 0, receives: 0 }),
    receive(now) {
      const message = messages.find((m) => m.visibleAt <= now);
      if (message) { message.visibleAt = now + visibility; message.receives++; }
      return message;
    },
    remove: (message) => { const i = messages.indexOf(message); if (i >= 0) messages.splice(i, 1); },
  };
}

// Record the id of the work and do the work as one step, so a repeat does nothing.
export function charge(db, { body }) {
  if (!body.id) throw new Error('message without an id');
  if (db.done.has(body.id)) return;
  db.done.add(body.id);
  db.total += body.amount;
}
```

Save this as `queue-check.mjs`:

```js
import { createQueue, charge } from './queue.mjs';

const naive = (db, { body }) => { db.total += body.amount; };
for (const [name, handle] of [['naive', naive], ['deduplicated', charge]]) {
  const queue = createQueue(30);
  const db = { total: 0, done: new Set() };
  queue.send({ id: 'order-7', amount: 100 });
  const workerA = queue.receive(0); // needs 45 seconds
  const workerB = queue.receive(31); // the message is visible again
  for (const message of [workerB, workerA]) { handle(db, message); queue.remove(message); }
  console.log(name, 'total', db.total, 'deliveries', workerA.receives);
}
```

It prints:

```text
naive total 200 deliveries 2
deduplicated total 100 deliveries 2
```

Nothing crashed. One worker was slow. In a real system, "one step" means a unique constraint on an id that names the work, such as the order id, in the same transaction as the work. A producer that sends twice makes two messages with two different message ids. If the work is a call to another service, send that service an idempotency key.

## Where it breaks in production

### One bad message stops everything

A message that always fails comes back until its retention time ends, 4 days by default in SQS, and then it is gone. Set a maximum number of receives and move it to a dead letter queue. Then alert on that queue, because a silent one is lost data. In a standard queue a moved message keeps its original send time, so give the dead letter queue a longer retention.

### Order is assumed

A standard SQS queue can deliver out of order, and a retry reorders any queue that moves on. Carry a version number and ignore older updates.

### The queue grows without anyone noticing

Producers faster than consumers look fine until messages expire. Watch the age of the oldest message, and decide what to refuse when it grows.

### "Exactly once" is read too widely

Kafka can give it for reading and writing its own topics with transactions. Effects in another system need that system's cooperation.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| At least once | No lost work | Duplicates to handle |
| At most once | No duplicates | Work can vanish |
| Strict ordering | Simple handlers | Less parallelism and a stuck message blocks its group |
| Long visibility timeout | Fewer repeats | A crashed job waits longer |

## Interview questions

### Why can a job run twice? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The worker did the work but the acknowledgement was late or lost, so the queue gave it to someone else. Or the producer sent it twice after a lost reply. Make the handler safe to repeat.

**Follow-ups**

- Where do you store the ids?

**Red flags**

- ‘The queue guarantees once.’

</details>

### A queue's backlog keeps growing. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find whether arrivals rose or handling slowed, look for retries and a poison message, check the dependency the workers call, then add workers only if that dependency can take it. Consider dropping or delaying work that has lost its value.

**Follow-ups**

- What would you alert on?

**Red flags**

- Adding workers without checking the database.

</details>

### Design order processing that emails, charges and ships. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write the order and an outbox row together, publish from the outbox, make each consumer idempotent, keep per order ordering by key, send failures to a dead letter queue with a replay tool and run the money steps as a saga with compensations. A message moved aside lets later ones for that order run, so hold them back or check versions.

**Follow-ups**

- How do you replay a day safely?

**Red flags**

- A database write and a publish with nothing joining them.

</details>

## Practise

**Exercise.** Add a maximum of three receives and a dead letter list to `createQueue`.

**Expected result.** A message whose handler always throws is received three times, then appears in the dead letter list and is never received again. Other messages keep flowing.

### Write it in the page

**Survive redelivery.** Write `consume(deliveries, maxReceives)`. Each delivery is `{ id, ok }`: a message arriving, and whether handling it would succeed this time. Handle each message successfully at most once, and ignore it after that. After a message has failed `maxReceives` times, move it to the dead letters and ignore it from then on. Return `{ handled, dead }`, the ids in the order each thing happened.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function consume(deliveries, maxReceives) {
  const handled = new Set();
  const dead = new Set();
  const failures = new Map();
  for (const { id, ok } of deliveries) {
    // Queues can deliver a message again after it was dealt with.
    if (handled.has(id) || dead.has(id)) continue;
    if (ok) {
      handled.add(id);
      continue;
    }
    failures.set(id, (failures.get(id) ?? 0) + 1);
    if (failures.get(id) === maxReceives) dead.add(id);
  }
  return { handled: [...handled], dead: [...dead] };
}
```

</details>
