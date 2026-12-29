---
title: "An LLM gateway: retries, fallbacks and budgets"
description: "The service between your product and the model providers, and the decisions it has to make when a call fails."
order: 21
exercise: llm-gateway
checked: 2026-12-28
sources:
  - name: "Claude API: errors and retries"
    url: https://platform.claude.com/docs/en/api/errors
  - name: "Claude API: rate limits"
    url: https://platform.claude.com/docs/en/api/rate-limits
  - name: "Claude API: streaming messages"
    url: https://platform.claude.com/docs/en/build-with-claude/streaming
related:
  - ai/latency-and-cost
  - ai/streaming-through-your-server
  - backend/timeouts-retries-and-breakers
---

## In brief

The browser never holds a provider key, so something of yours sits between the product and the model. Once several features call models, teams tend to make that one service: a **gateway**. It holds the keys, chooses the model, retries, falls back, counts tokens, enforces budgets and writes the trace.

A frontend developer meets it as the thing that answers `429`. Building it means deciding what that answer should be.

## How it works

A request names a feature, not a model. The gateway looks up which models that feature may use, in order, checks the caller's budget, and calls the first.

Failures split in two. A rate limit, an overload, a server error or a dropped connection may work a moment later, or on another model. A bad request or a bad key will fail the same way every time, so retrying only adds load and delay. When the response says how long to wait, wait that long.

Streaming changes the rules. A provider can report an error after it has answered `200` and sent text. By then your user has read half a reply, so a silent retry would repeat or contradict it. Retry only while nothing has been sent on.

Budgets need two steps, because you learn the real cost at the end. Reserve the most the call could use before making it, then settle with the real usage.

Save this as `gateway.mjs`.

```js
const RETRYABLE = new Set([408, 409, 429, 500, 502, 503, 504, 529]);

export function createGateway({ models, budget, attempts = 2, wait = async () => {} }) {
  const spent = new Map();
  return {
    spent: (tenant) => spent.get(tenant) ?? 0,
    async run({ tenant, maxTokens }, call, send) {
      if ((spent.get(tenant) ?? 0) + maxTokens > budget) return { status: "over budget" };
      spent.set(tenant, (spent.get(tenant) ?? 0) + maxTokens); // reserve first
      let used = 0;
      const tried = [];
      try {
        for (const model of models) {
          for (let attempt = 1; attempt <= attempts; attempt++) {
            let sent = false;
            tried.push(model);
            try {
              used += await call(model, (text) => ((sent = true), send(text)));
              return { status: "ok", model, tried };
            } catch (error) {
              used += error.used ?? (sent ? maxTokens : 0); // cost unknown: assume the most
              if (sent) return { status: "cut off", model, tried };
              if (error.status !== undefined && !RETRYABLE.has(error.status)) return { status: "rejected", tried };
              if (attempt < attempts) await wait(error.retryAfter ?? 2 ** (attempt - 1));
            }
          }
        }
        return { status: "unavailable", tried };
      } finally {
        spent.set(tenant, spent.get(tenant) - maxTokens + used); // settle
      }
    },
  };
}

const failing = (status, extra = {}) => Object.assign(new Error(String(status)), { status, ...extra });
const script = (steps) => async (model, send) => {
  const step = steps.shift();
  if (step.text) send(step.text);
  if (step.status) throw failing(step.status, step);
  return step.used;
};

const waits = [];
const gateway = createGateway({ models: ["large", "small"], budget: 1000, wait: async (s) => waits.push(s) });
const ask = async (label, steps, maxTokens = 400) => {
  const text = [];
  const result = await gateway.run({ tenant: "acme", maxTokens }, script(steps), (part) => text.push(part));
  console.log(label.padEnd(20), result.status, (result.tried ?? []).join(" "), `| used ${gateway.spent("acme")}`);
};

await ask("rate limited once", [{ status: 429, retryAfter: 7 }, { text: "Hi", used: 120 }]);
await ask("large is down", [{ status: 529 }, { status: 529 }, { text: "Hi", used: 90 }]);
await ask("bad request", [{ status: 400 }]);
await ask("fails mid answer", [{ text: "The refund", status: 529, used: 200 }]);
await ask("asks for too much", [], 700);
console.log("waited", waits.join(" then "), "seconds");
```

It prints:

```text
rate limited once    ok large large | used 120
large is down        ok large large small | used 210
bad request          rejected large | used 210
fails mid answer     cut off large | used 410
asks for too much    over budget  | used 410
waited 7 then 1 seconds
```

The model is small on purpose. It reserves once per request, so failed attempts that are still billed can pass the budget. A real gateway reserves for each attempt and counts input as well as output. A real gateway adds a deadline for the whole request, random jitter on the waits, a circuit breaker so that a model known to be down is skipped, and a budget that lives in a shared store with an atomic update. Some SDKs already retry on their own, so turn that off or count it, or the attempts multiply.

## Where it breaks in production

- **Retries multiply.** The SDK retries, the gateway retries, the client retries. One user action becomes a dozen calls during an outage.
- **The fallback was never tested.** A smaller model gets a prompt written for a larger one, or does not support a tool or output format the feature needs. Run your evaluations on every model in the list.
- **A spend limit is not a rate limit.** The Claude API answers `429` when you reach the monthly cap of your usage tier, and `400` for a limit you set yourself. Neither clears in seconds. Read the error, do not retry it, and alert.
- **Parallel calls slip past the budget.** Checking and adding in two steps lets many requests pass at once. Reserve atomically.
- **The log holds the conversation.** Traces with prompts and replies are personal data. Decide who reads them and for how long.
- **The gateway is now a single point of failure.** Every AI feature stops with it. Run more than one instance and keep it boring.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Gateway service | Keys, limits and traces in one place | One more hop to run and to keep up |
| Library inside each service | No extra hop | Rules drift apart between services |
| Fall back to another model | The feature stays up | Quality and behaviour change without anyone choosing it at that moment |
| Fail with a clear message | Predictable | The feature is down when the model is |
| Reserve the maximum | Parallel calls cannot slip past the budget | Refuses some calls that would have fitted |

## Interview questions

### Why not call the model provider from the browser? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The key would be public, and anyone could spend with it. The server keeps the key, knows who is asking, limits them and records what happened.

**Follow-ups**
- What if the provider offers short lived tokens for browsers?

**Red flags**
- Hiding the key in an environment variable that the build copies into the bundle.

</details>

### The provider returns errors for a minute. What should your service do? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Retry only the errors that can pass, a small number of times, with growing waits and jitter, or the wait the response asks for. Keep within one deadline for the user. After that fall back or say plainly that it is unavailable.

**Follow-ups**
- What if text has already reached the user?

**Red flags**
- Retrying a `400`.
- Retrying at once, without limit.

</details>

### One customer's batch job uses the whole rate limit. Design the fix. (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Limits per tenant in the gateway, counted in tokens as well as requests, with a reservation before each call. Interactive traffic and batch traffic get separate queues and shares, so a job waits and a person does not. Batch work that can wait goes to a batch endpoint if the provider has one. I show each tenant their usage.

**Follow-ups**
- How do you share unused capacity?
- What do you return to a caller over the limit?

**Red flags**
- One global counter for everyone.

</details>

### You are asked to make every AI feature work when your main provider is down. What do you say? (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask which features are worth that cost. A second model or provider means prompts, tools and evaluations maintained twice, and data terms agreed twice. For the features that justify it I define the fallback, test it on a schedule by sending real traffic there, and say what is degraded. The rest fail clearly and keep the rest of the product working.

**Follow-ups**
- How do you know the fallback still works today?
- Which data may not go to the second provider?

**Red flags**
- A fallback list that has never served a request.

</details>

## Practise

**Exercise.** Add a circuit breaker: after three failures in a row on a model, skip it for the next two requests.

**Expected result.** With `large` always answering `529`, the first request tries `large` twice then `small`. The second tries `large` once, which opens the breaker, then `small`. The third and fourth go straight to `small`, and the fifth tries `large` again.

### Write it in the page

**Limit each tenant.** Write `admit(requests, { capacity, perSecond })` as a token bucket per tenant. Requests come in time order as `{ at, tenant, cost }`, with `at` in seconds. A bucket starts full, refills at `perSecond` and never holds more than `capacity`. Admit a request only if its cost fits, and take nothing from the bucket when you refuse. Return true or false for each.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function admit(requests, { capacity, perSecond }) {
  const buckets = new Map();
  return requests.map(({ at, tenant, cost }) => {
    const bucket = buckets.get(tenant) ?? { level: capacity, at };
    // Refill for the time that has passed, up to the top.
    const level = Math.min(capacity, bucket.level + (at - bucket.at) * perSecond);
    const ok = cost <= level;
    buckets.set(tenant, { level: ok ? level - cost : level, at });
    return ok;
  });
}
```

</details>
