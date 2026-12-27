---
title: "Design a rate limiter"
description: "Fixed window, sliding window and token bucket limits, how to run them across servers, what to tell the client, and how the design question goes."
order: 1
checked: 2026-12-27
sources:
  - name: "RFC 6585, section 4, 429 Too Many Requests"
    url: https://www.rfc-editor.org/rfc/rfc6585.html#section-4
  - name: "IETF draft, RateLimit header fields for HTTP (a draft and not a standard)"
    url: https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
  - name: "Stripe, Scaling your API with rate limiters"
    url: https://stripe.com/blog/rate-limiters
  - name: "Cloudflare, How we built rate limiting capable of scaling to millions of domains"
    url: https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
  - name: "Redis documentation, INCR"
    url: https://redis.io/docs/latest/commands/incr/
  - name: "Redis documentation, Scripting with Lua"
    url: https://redis.io/docs/latest/develop/programmability/eval-intro/
cases: [rate-limit-ui-cooldown]
related: [backend/idempotency-keys]
---

## In brief

A rate limiter decides whether to serve a request now, based on what the same caller has done recently. It protects a shared service from one busy script, keeps costs bounded and shares capacity fairly. The usual refusal is [`429 Too Many Requests`](https://www.rfc-editor.org/rfc/rfc6585.html#section-4), which may carry a `Retry-After` header.

You already limit rates in the browser with throttle and debounce. Those are polite: the client chooses to wait. A server limit has to hold against clients that do not.

## How it works

Settle four things first: who is limited (user, API key, tenant, IP address), what is counted (requests, requests in flight, tokens, money), over what period, and what happens at the limit.

Then pick an algorithm.

- **Fixed window.** Count requests per clock minute. One counter per key.
- **Sliding log.** Keep the time of every request and count those in the last 60 seconds. Exact, and memory grows with traffic.
- **Sliding window counter.** Keep two counters and weight the previous window by how much of it still overlaps. With 42 requests in the last minute, 18 in this one and 15 seconds gone, the estimate is [42 × 45/60 + 18 = 49.5](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/).
- **Token bucket.** A bucket holds up to `capacity` tokens and refills at a steady rate. Each request takes one. Capacity sets the burst you allow and refill sets the long-run rate. [Stripe uses it](https://stripe.com/blog/rate-limiters).

Save the two simplest to compare as `rate-limit.mjs`. The time is passed in, so tests need no waiting.

```js
// Fixed window: one counter per clock window.
export function fixedWindow({ limit, windowMs }) {
  const counts = new Map();
  return (key, now) => {
    const id = `${key}:${Math.floor(now / windowMs)}`;
    const count = counts.get(id) ?? 0;
    if (count >= limit) return false;
    counts.set(id, count + 1);
    return true;
  };
}

// Token bucket: capacity sets the burst, refill sets the long-run rate.
export function tokenBucket({ capacity, refillPerSecond }) {
  const buckets = new Map();
  return (key, now) => {
    const bucket = buckets.get(key) ?? { tokens: capacity, at: now };
    const seconds = Math.max(0, now - bucket.at) / 1000; // another server's clock may be behind
    bucket.tokens = Math.min(capacity, bucket.tokens + seconds * refillPerSecond);
    bucket.at = Math.max(bucket.at, now);
    buckets.set(key, bucket);
    const short = 1 - bucket.tokens;
    if (short > 1e-9) { // the margin absorbs rounding from many small refills
      return { allowed: false, retryAfter: Math.ceil(short / refillPerSecond - 1e-9) };
    }
    bucket.tokens -= 1;
    return { allowed: true, remaining: Math.floor(bucket.tokens) };
  };
}
```

## Where it breaks in production

### The window edge lets through twice the limit

A limit of 10 a minute, ten requests just before the minute turns and ten just after. Run this as `demo.mjs`:

```js
import { fixedWindow, tokenBucket } from './rate-limit.mjs';

const fixed = fixedWindow({ limit: 10, windowMs: 60_000 });
const bucket = tokenBucket({ capacity: 10, refillPerSecond: 10 / 60 });
const times = [...Array(10).fill(59_900), ...Array(10).fill(60_100)];

console.log('fixed window:', times.filter((t) => fixed('a', t)).length, 'allowed in 200 ms');
console.log('token bucket:', times.filter((t) => bucket('a', t).allowed).length, 'allowed in 200 ms');
console.log('retry after', bucket('a', 60_100).retryAfter, 'seconds');
```

```text
fixed window: 20 allowed in 200 ms
token bucket: 10 allowed in 200 ms
retry after 6 seconds
```

The bucket does not promise "at most 10 in any minute" either. A caller who spends all ten at once earns one more every six seconds, so 19 get through in the first 59 seconds. Capacity is the burst and refill is the long-run rate. If the limit must hold over every window, lower the capacity or use a sliding window.

### Each server counts alone

The maps above live in one process. Behind a load balancer with four servers, a caller can get up to four times the limit, and the number changes when you scale. Move the count to one shared store such as Redis, or give each server a share of the limit and accept the error.

### Read, then write, races

Two servers read a count of 9, both allow, both write 10. Make the check and the update one atomic step. A Redis [Lua script runs atomically](https://redis.io/docs/latest/develop/programmability/eval-intro/), and blocks the server while it runs, so keep it short.

A related trap: `INCR` followed by a separate `EXPIRE`. If the client stops between them, the counter [never expires](https://redis.io/docs/latest/commands/incr/#pattern-rate-limiter). Do both in one script.

### The keys pile up

The fixed window above keeps every old window for ever, and the bucket map keeps every caller it has seen. In a real store, give each key an expiry. Think about who controls the key: if it is something a caller can invent, such as an unverified header, they can create as many as they like and dodge the limit.

### The limiter itself fails

If the store is down, do you let requests through or refuse them? Stripe [fails open](https://stripe.com/blog/rate-limiters) so a broken limiter does not take the API with it. A limit that guards money or login attempts may need the opposite. Decide per limit, and alert when the fallback is in use.

### Every client retries at once

Tell them when to come back with `Retry-After`, and expect clients to add their own random delay. An [IETF draft](https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/) proposes `RateLimit-Policy` and `RateLimit` headers so a client can slow down before it is refused. It is not a standard yet, so existing APIs use their own header names.

## Trade-offs

| Algorithm | Memory per key | Burst behaviour | Accuracy |
|---|---|---|---|
| Fixed window | One counter | Up to twice the limit at the edge | Rough |
| Sliding log | One entry per request | None past the limit | Exact |
| Sliding window counter | Two counters | Smoothed | Close estimate |
| Token bucket | Two numbers | Chosen by capacity | Exact for its own rule |

Cloudflare measured the sliding window counter on [400 million requests from 270,000 sources](https://blog.cloudflare.com/counting-things-a-lot-of-different-things/): 0.003% were wrongly allowed or limited.

A rate limit is one tool of several. Stripe also [limits requests in progress at once](https://stripe.com/blog/rate-limiters) for expensive endpoints, and sheds low priority traffic with `503` when the whole system is short of room.

## Interview questions

### What does a `429` mean, and what should the client do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The caller sent too many requests in a period. Wait as long as `Retry-After` says, or back off with growing, randomised delays if it is absent, give up after a few tries, and tell the user when the action did not happen.

**Follow-ups**

- How is it different from `503`?
- Which requests are safe to retry at all?

**Red flags**

- Retrying at once in a loop.
- Treating it as a server crash.

</details>

### Limit each API key to 100 requests a minute across many servers. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask whether bursts are fine and how exact it must be. Token bucket or sliding window counter, stored in a shared store, updated by one atomic script, with expiry on keys. Return `429` with `Retry-After`. Say what happens if the store is down, and put the check early, before expensive work.

**Follow-ups**

- What is the cost of one network round trip per request, and how would you reduce it?
- Where in the request path does it sit: gateway, middleware or service?

**Red flags**

- A counter in process memory with several servers.
- Read, compare and write as three separate calls.

</details>

### How do you enforce one tenant's limit when its traffic arrives from all over the world? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A single counter in one region adds latency everywhere else. Choose what to give up: one home region per key (exact, slower from far away), or local counters that sync (fast, can overshoot). Size the overshoot, say whether the limit is for protection or billing, and keep billing counts in a separate exact path.

**Follow-ups**

- How do you handle one key so busy it overloads a single shard?
- How would you change a limit without a deploy?

**Red flags**

- Claiming a globally exact limit with no added latency.
- No number for how far over it can go.

</details>

### Design limits for an API that calls a language model. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Requests are a poor unit when one costs a hundred times another. Limit tokens or money as well as requests and concurrent calls, per user and per tenant. Reserve an estimate before the call and settle with the real usage after. Protect interactive traffic from batch work, and make the refusal say which limit was hit.

**Follow-ups**

- The estimate is far too low. What happens?
- How do you stop one tenant using the whole provider quota?

**Red flags**

- Only counting requests.
- No way to see who is near their limit.

</details>

## Practise

**Exercise.** Add `slidingWindow({ limit, windowMs })` to `rate-limit.mjs` with two counters, and run it with the same twenty requests. Then make `tokenBucket` take a `cost` argument.

**Expected result.** With the estimate compared to the limit as `previous * overlap + current >= limit`, the sliding window lets 10 through before the edge and 1 after it, because almost all of the last window still counts. A request costing more than `capacity` can never pass, so reject it with its own error instead of a retry time.
