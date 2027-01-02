---
title: "Caching and stampedes: when the cache expires for everyone"
description: "Where to cache, how stale is acceptable and how to stop a thousand misses hitting the database at once."
order: 28
exercise: caching-and-stampedes
checked: 2026-12-28
sources:
  - name: "RFC 5861: HTTP stale-while-revalidate and stale-if-error"
    url: https://www.rfc-editor.org/rfc/rfc5861.html
  - name: "Redis: SET"
    url: https://redis.io/docs/latest/commands/set/
related:
  - backend/connection-pools
  - backend/api-design
  - backend/replication-and-consistency
---

## In brief

A cache trades freshness for speed. The first question is how old an answer may be. The second is what happens at the moment a popular entry expires, when every request misses at once.

## How it works

A request checks the cache, and on a miss loads the value, stores it with a lifetime and returns it. Three habits stop a stampede:

- **One load per key.** Requests that miss together wait for the same load.
- **Serve stale while refreshing.** RFC 5861 names this `stale-while-revalidate` for HTTP caches.
- **Spread the expiry.** Add a little randomness to lifetimes so keys do not expire together.

Save this as `cache.mjs`:

```js
export function createCache({ load, freshMs, staleMs, now = Date.now }) {
  const entries = new Map();
  const loading = new Map();
  function refresh(key) {
    if (!loading.has(key)) {
      loading.set(key, (async () => {
        try {
          // start in a later microtask, so a loader that throws at once still clears the entry
          const value = await Promise.resolve().then(() => load(key));
          entries.set(key, { value, at: now() });
          return value;
        } finally {
          loading.delete(key);
        }
      })());
    }
    return loading.get(key);
  }
  return async function get(key) {
    const entry = entries.get(key);
    const age = entry ? now() - entry.at : Infinity;
    if (age < freshMs) return entry.value;
    if (age < freshMs + staleMs) {
      refresh(key).catch(() => {}); // the old value is still good enough
      return entry.value;
    }
    return refresh(key);
  };
}
```

Save this as `cache-check.mjs`:

```js
import { createCache } from './cache.mjs';

let time = 0;
let loads = 0;
const get = createCache({ load: async () => `v${++loads}`, freshMs: 100, staleMs: 100, now: () => time });
console.log(await Promise.all([get('a'), get('a'), get('a')]), 'loads', loads);
time = 150;
console.log('stale', await get('a'));
await new Promise((resolve) => setTimeout(resolve, 0)); // the refresh finishes
console.log('then', await get('a'), 'loads', loads);
time = 1000;
console.log(await get('a'), 'loads', loads);
```

It prints:

```text
[ 'v1', 'v1', 'v1' ] loads 1
stale v1
then v2 loads 2
v3 loads 3
```

If a background refresh fails, the old value is served and the next request tries again, so a real system adds a pause between tries.

This joins loads inside one process. Across many servers, a short lock such as Redis `SET` with `NX` and an expiry lets one of them load. Give the lock a random value and release it only if the value still matches. Redis notes that this simple lock is weaker than its Redlock algorithm, so treat it as a way to reduce load, not as a guarantee.

## Where it breaks in production

### The key forgets who is asking

A response cached without the user or tenant in its key is shown to someone else.

### Errors are cached

A failed load is stored as the answer for an hour. Cache only what you mean to.

### Invalidation races a read

A slow read stores the old value after the delete. Version the key, or set a short lifetime as a backstop.

### The cache dies

Every request reaches the database at once. Know whether it survives that, and limit what passes.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Long lifetime | Few loads | Stale answers |
| Delete on write | Fresh sooner | Every writer must remember |
| Serve stale | No waiting at expiry | Some see old data |
| In process cache | Very fast | Each server differs |

## Interview questions

### Where can a web app cache? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The browser, a CDN, the application and the database each can. Name what may be cached at each and for how long.

**Follow-ups**

- What must never sit in a shared cache?

**Red flags**

- "Just use Redis."

</details>

### A popular key expires and the database falls over. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Join concurrent loads and serve the stale value while one request refreshes. Across servers, use a short lock. Spread expiry times so that other keys do not expire together.

**Follow-ups**

- What if the load fails?

**Red flags**

- Only raising the lifetime.

</details>

### How do you keep a cache right after writes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what staleness users accept, delete or version the key on write, keep a lifetime as a backstop and read from the source where a wrong answer costs money.

**Follow-ups**

- How would you detect drift?

**Red flags**

- Claiming the cache is always consistent.

</details>

## Practise

**Exercise.** Make the lifetime of each entry random between 90 and 110 percent of `freshMs`, with the random function passed in.

**Expected result.** Pass a scripted function that returns 0 and then 1. Two entries loaded together expire at different times, and the test is repeatable.

### Write it in the page

**One load per key.** Write `serve(requests, { ttl, loadTime })`. Requests are `{ at, key }` in time order. A load started at time `t` is ready at `t + loadTime`, and its value stays fresh for `ttl` after that, not counting the last instant. For each request return `'load'` if it must start one, `'join'` if one is already under way, and `'hit'` if a fresh value is there.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function serve(requests, { ttl, loadTime }) {
  const ready = new Map();
  return requests.map(({ at, key }) => {
    const when = ready.get(key);
    // Waiting on the load already started is what stops the stampede.
    if (when !== undefined && at < when) return 'join';
    if (when !== undefined && at < when + ttl) return 'hit';
    ready.set(key, at + loadTime);
    return 'load';
  });
}
```

</details>
