---
title: Timeouts, retries and circuit breakers
description: "How a slow dependency takes a system down, why retries multiply through layers and how deadlines, jitter and budgets keep a failure small."
order: 17
checked: 2026-12-27
sources:
  - name: "AWS Builders' Library: Timeouts, retries and backoff with jitter"
    url: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
  - name: "Google SRE book: Addressing cascading failures"
    url: https://sre.google/sre-book/addressing-cascading-failures/
  - name: "Google SRE book: Handling overload"
    url: https://sre.google/sre-book/handling-overload/
  - name: "Azure Architecture Center: Circuit Breaker pattern"
    url: https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker
related:
  - backend/idempotency-keys
  - backend/node-graceful-shutdown
  - ai/latency-and-cost
---

## In brief

A call to another service can fail, or worse, never answer. A timeout frees your resources. A retry hides a passing fault and adds load to a struggling service. Used without limits, retries turn a small failure into an outage.

## How it works

Every remote call gets a timeout. AWS describes choosing one from the dependency's latency: decide what rate of false timeouts you accept, then take that percentile.

Set one deadline for the whole request and pass down what is left, so no service works on an answer nobody is waiting for. Retry only errors that can pass, only operations that are safe to repeat, after a wait that grows and has randomness in it so clients do not return together. Cap retries across the process too. Google's SRE book gives a retry budget such as 60 retries a minute. After that, do not retry. Let the request fail.

Save this as `retry.mjs`:

```js
// Retries with random backoff, from a shared budget. No new attempt starts after the deadline.
export function createBudget(max) {
  let left = max; // real budgets refill, for example per minute
  return () => left-- > 0;
}

export async function retry(call, { attempts = 3, base = 100, cap = 1000, deadline, spend = () => true, clock }) {
  for (let attempt = 1; ; attempt++) {
    const left = deadline - clock.now();
    if (left <= 0) throw new Error('deadline passed');
    try {
      return await call(left); // the call must give up by itself after this long
    } catch (error) {
      const wait = Math.floor(clock.random() * Math.min(cap, base * 2 ** (attempt - 1)));
      const late = clock.now() + wait >= deadline;
      if (!error.retryable || attempt >= attempts || late || !spend()) throw error;
      await clock.sleep(wait);
    }
  }
}
```

Save this as `retry-check.mjs`:

```js
import { retry, createBudget } from './retry.mjs';

let time = 0;
const clock = { now: () => time, random: () => 0.5, sleep: async (ms) => { time += ms; } };
const busy = () => Object.assign(new Error('busy'), { retryable: true });

// a database that is down, behind three layers of code
async function databaseCalls(attemptsPerLayer) {
  let calls = 0;
  let call = async () => { calls++; throw busy(); };
  for (const attempts of attemptsPerLayer) {
    const inner = call;
    call = () => retry(inner, { attempts, deadline: Infinity, clock });
  }
  await call().catch(() => {});
  return calls;
}
console.log('every layer retries', await databaseCalls([3, 3, 3]));
console.log('one layer retries', await databaseCalls([3, 1, 1]));

const spend = createBudget(5);
let calls = 0;
for (let request = 0; request < 100; request++) {
  await retry(async () => { calls++; throw busy(); }, { deadline: Infinity, spend, clock }).catch(() => {});
}
console.log('100 failing requests, budget of 5', calls);
```

It prints:

```text
every layer retries 27
one layer retries 3
100 failing requests, budget of 5 105
```

This code cannot stop a call that hangs. Each call needs its own timeout, for example `AbortSignal.timeout(left)` passed to `fetch`.

A circuit breaker adds a memory of recent failures. It has three states. Closed: calls pass and failures are counted. Open: calls fail at once and the dependency gets no traffic. Half open: after a wait, a few trial calls pass. If they work the breaker closes, and if they fail it opens again.

One request became 27 database calls. AWS gives the same sum for five layers: 243 times the load.

## Where it breaks in production

### A timeout is not a no

The work may have happened. Retrying a payment without an idempotency key can charge twice.

### The default timeout is very long

Some clients wait far longer than any user will. Set timeouts for connecting and for the whole call, and check what your library does by default.

### Health checks join the pile

If a check fails when a shared dependency is slow, the platform restarts healthy instances and removes capacity. Separate "this process is broken" from "something it needs is slow".

### The breaker surprises you

A circuit breaker stops calls after too many failures and tries again later. AWS notes that it adds a second mode that is hard to test and can lengthen recovery. Test the open and half open states before you rely on them.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Short timeout | Frees resources fast | Fails requests that would have finished |
| Long timeout | Fewer false failures | Threads, memory and connections pile up |
| Retries | Hides brief faults | More load at the worst time |
| Retry budget | Bounds that load | Some requests fail that a retry would have saved |
| Circuit breaker | Stops calling what is down | State to tune and test |

## Interview questions

### Which errors do you retry? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Those likely to pass, such as a refused connection, a 503 or a 429 after the stated wait. Not a 400 or a 401. Only if repeating the operation is safe.

**Follow-ups**

- Is a timeout safe to retry?

**Red flags**

- Retrying everything in a loop.

</details>

### A dependency slowed down and your whole service stopped. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Calls waited with no or long timeouts, so requests piled up and held connections or memory, and retries added load. Add timeouts and a deadline, limit concurrent calls to the dependency and fail fast for the parts that need it.

**Follow-ups**

- What still works for the user meanwhile?

**Red flags**

- Adding more instances as the only answer.

</details>

### Set the retry policy for a system with four services in a chain. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Retry at one layer. Near the failure wastes less work. At the edge you know how long the user will still wait. Propagate one deadline, use jittered backoff with a budget, make writes idempotent, return errors that say whether to retry and watch the ratio of retries to requests.

**Follow-ups**

- How do you test it?

**Red flags**

- Three retries in every service.

</details>

### What does a circuit breaker add to retries? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Retries help with a fault that passes in moments. A breaker handles one that lasts: after enough failures it fails calls at once, then lets a few through to see whether the dependency is back. Say what the user gets while it is open.

**Follow-ups**

- One breaker for the whole service or one per dependency?

**Red flags**

- A breaker with no fallback and no alert.

</details>

## Practise

**Exercise.** Make `retry` honour a `retryAfter` value on the error, in milliseconds, and never wait past the deadline.

**Expected result.** With a fake clock, an error asking for 400 ms is retried at 400 ms. One asking for longer than the time left is thrown at once, with no sleep.
