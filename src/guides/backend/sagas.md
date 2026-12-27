---
title: "Sagas: a change across several services"
description: "No single transaction spans your services. Run local steps, undo them when one fails and handle the step whose result you never learned."
order: 20
checked: 2026-12-27
sources:
  - name: "microservices.io: Saga"
    url: https://microservices.io/patterns/data/saga.html
  - name: "AWS Builders' Library: Timeouts, retries and backoff with jitter"
    url: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
related:
  - backend/queues-and-delivery
  - backend/webhooks-and-outbox
  - backend/idempotency-keys
---

## In brief

Placing an order can reserve stock in one service, charge a card in another and book a courier in a third. No local transaction covers all three. A saga runs them as local transactions and, when one fails, runs compensating actions for the ones before.

## How it works

In an orchestrated saga one component tells each service what to do and records where it has got to. In a choreographed saga each service reacts to the events of the last. A compensation is a new action, such as a refund or releasing a reservation. It does not erase history.

The difficult case is a step that times out. You do not know whether it happened. First ask for its status, or retry with the same key. If you still cannot tell, undo it too. A charge that was still on its way can land after the undo, so the service must refuse it or you must find it later by reconciling. Write every compensation so it is safe to run twice and safe to run when the step never happened.

Save this as `saga.mjs`:

```js
// Undo in reverse, including the step that failed: a timeout does not mean nothing happened.
export async function runSaga(steps) {
  const started = [];
  for (const step of steps) {
    started.push(step);
    try {
      await step.run();
    } catch {
      for (const previous of started.reverse()) await previous.undo();
      return { ok: false, at: step.name };
    }
  }
  return { ok: true };
}
```

Save this as `saga-check.mjs`:

```js
import { runSaga } from './saga.mjs';

const world = { stock: 1, reserved: new Set(), charges: new Set() };
const steps = [
  {
    name: 'reserve',
    run: async () => { if (!world.reserved.has('o1')) world.stock--; world.reserved.add('o1'); },
    undo: async () => { if (world.reserved.delete('o1')) world.stock++; },
  },
  {
    name: 'charge',
    run: async () => { world.charges.add('o1'); throw new Error('timeout'); }, // charged, reply lost
    undo: async () => { world.charges.delete('o1'); },
  },
  { name: 'ship', run: async () => {}, undo: async () => {} },
];
console.log(await runSaga(steps), 'stock', world.stock, 'charges', world.charges.size);
```

It prints:

```text
{ ok: false, at: 'charge' } stock 1 charges 0
```

Push the step onto the list after it succeeds instead, and the customer stays charged for a cancelled order.

This sample keeps everything in memory. A real orchestrator saves each state change, so a restart carries on, and retries a compensation that fails until it works or a person is told.

## Where it breaks in production

### Other people see the half done state

A saga has no isolation. Another request can read reserved stock or a pending order. Give records an explicit pending status and decide what each reader may do with it.

### A step cannot be undone

A sent email cannot be unsent. Put such steps last, after the ones that can fail. Once one has run, finish the saga by retrying what is left instead of undoing.

### The compensation arrives first

With messages, a cancel can overtake the action it cancels. Record the cancel and refuse the late action.

### Nobody can say where an order is

Keep a saga record with its state, and alert on sagas older than they should be.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Orchestration | One place shows the flow and its state | That component grows and must be reliable |
| Choreography | No central coordinator | The flow is spread across services |
| One database transaction | Atomic and simple | The data must live together |
| Two phase commit | Atomic across participants | Participants hold locks while they wait, and not all support it |

## Interview questions

### What is a compensating action? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A new operation that reverses the effect of an earlier one, such as a refund for a charge. The original still happened and is still recorded.

**Follow-ups**

- Name a step with no compensation.

**Red flags**

- Calling it a rollback of the database.

</details>

### The payment call timed out. What does your order flow do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat the result as unknown. Ask the provider for the status by your idempotency key, retry with the same key, and if it cannot be settled, void or refund and release stock. Show the customer a pending state.

**Follow-ups**

- What if the status call also fails?

**Red flags**

- Assuming it failed and charging again.

</details>

### When would you avoid a saga? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the data can live in one database and one transaction, or when the business cannot accept visible intermediate states. Splitting services created the need, so question the split before building the machinery.

**Follow-ups**

- How do you move a saga's steps without losing orders in flight?

**Red flags**

- Sagas for two tables in one service.

</details>

## Practise

**Exercise.** Make `runSaga` retry a failing compensation up to five times and report any that still fail.

**Expected result.** A compensation that fails twice succeeds on the third try. One that always fails appears in the result, and the other compensations still run.
