---
title: "Serverless functions"
description: "What stays between calls, how many environments a load needs, what a cold start is, and what breaks when functions meet a database."
order: 45
checked: 2026-12-28
sources:
  - name: "AWS Lambda: execution environment lifecycle"
    url: https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html
  - name: "AWS Lambda: concurrency"
    url: https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
  - name: "AWS Lambda: function timeout"
    url: https://docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html
related:
  - backend/connection-pools
  - backend/queues-and-delivery
  - backend/idempotency-keys
  - backend/containers-and-health-checks
  - system-design/capacity-estimates
---

## In brief

You upload a handler and the platform runs it when a request or an event arrives. You manage no servers, but you do not get one long running process either. The platform creates **execution environments**, sends each one request at a time in the basic model, freezes it afterwards and may use it again. The examples here are AWS Lambda; other platforms differ in their limits.

## How it works

- **Cold start.** A new environment downloads the code and starts the runtime, then runs everything outside your handler. The first request waits for all of it.
- **Warm call.** A reused environment still has what you declared outside the handler: clients, parsed configuration, open connections. It is a cache, never a guarantee.
- **Concurrency.** It is how many requests are in flight at once, about the request rate times the time each takes. Each needs its own environment.
- **Limits.** By default an AWS account has 1,000 concurrent executions in a Region, shared by its functions. Reserved concurrency sets one function's share and cap. Provisioned concurrency keeps environments ready in advance.
- **Time.** The default timeout is 3 seconds. At the date checked it can be raised to 1,800 seconds (30 minutes), and with Lambda Managed Instances, asynchronous calls and most event source calls can run for 5,400 seconds (90 minutes). A service that calls you may stop waiting long before that.

Save this as `warm.mjs`.

```js
// What one environment keeps between calls, and how many environments a load needs.
function environment() {
  let config; // declared outside the handler, so it survives a warm call
  let calls = 0;
  return async function handler(user) {
    calls += 1;
    config ??= `loaded on call ${calls}`;
    return `${user}: call ${calls}, config ${config}`;
  };
}
const first = environment();
const second = environment();
console.log(await first('ana'));
console.log(await first('ben'));
console.log(await second('cal'));
const needed = (perSecond, seconds) => Math.ceil(perSecond * seconds);
for (const seconds of [0.2, 3]) {
  console.log(`100 requests a second at ${seconds} s each need ${needed(100, seconds)} environments`);
}
```

It prints:

```text
ana: call 1, config loaded on call 1
ben: call 2, config loaded on call 1
cal: call 1, config loaded on call 1
100 requests a second at 0.2 s each need 20 environments
100 requests a second at 3 s each need 300 environments
```

The second environment starts with nothing, although the first has run twice. The numbers for 100 requests a second are averages: a burst needs more.

## Where it breaks in production

- **The database runs out of connections.** Every environment holds its own pool, so 300 environments can mean 300 connections or more. Keep the pool tiny, cap the function, or put a connection proxy between them.
- **State in memory.** A counter or a session kept in a variable is split across environments and vanishes with them.
- **Work after the response.** The environment is frozen when the handler finishes, so work you started and did not await may pause or never complete.
- **A slow dependency.** Longer calls mean more environments at the same rate, until the limit is reached and requests are throttled.
- **Leftovers.** Files in temporary storage and global variables can be seen by the next call. Never keep one user's data there.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Functions | No servers, scales out on its own | Cold starts, limits, many short lived connections |
| Containers that stay up | Steady latency, pooled connections | You size and run them |
| Provisioned concurrency | Fewer cold starts | You pay for waiting environments |
| Reserved concurrency | Protects the database and other functions | Throttles sooner |

## Interview questions

### What is a cold start? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The extra time when the platform has to create a new environment and run the start up code before the handler can run.

**Follow-ups**

- What makes it longer?
- Which requests see it?

**Red flags**

- Saying every request pays it

</details>

### Your function works in tests and exhausts the database in a sale. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Concurrency rose, each environment opened its own connections, and the database has a fixed maximum. Limit the function, keep one or two connections each, and pool outside the function.

**Follow-ups**

- How many environments at 200 requests a second and 2 seconds each?
- What do the refused requests get?

**Red flags**

- Raising the database limit as the only fix

</details>

### Where would you keep state between two calls? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In a database, a cache or a queue outside the function. Memory is only an optimisation that may be empty.

**Follow-ups**

- What is safe to keep outside the handler?

**Red flags**

- A global variable as the source of truth

</details>

### Would you move an API with steady heavy traffic to functions? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure first. Steady load often suits long running containers, while spiky or rare work suits functions. Compare latency targets, connection use, cost at the real rate and who operates it.

**Follow-ups**

- What would you move first?

**Red flags**

- Choosing from fashion
- No cost estimate

</details>

## Practise

**Exercise.** In `warm.mjs`, change the slow case to 5 seconds. Predict the number of environments before you run it.

**Expected result.** `500 environments`. The rate did not change, only the time each request stays in flight.
