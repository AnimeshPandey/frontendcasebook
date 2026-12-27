---
title: An LRU cache with expiry
description: "The classic interview cache in JavaScript: recency from a Map, time to live, the bugs interviewers look for and what real stores do."
order: 5
checked: 2026-12-27
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "Redis: Key eviction"
    url: https://redis.io/docs/latest/develop/reference/eviction/
related:
  - coding/concurrency-limit
  - ai/context-and-caching
---

## In brief

Build a cache that holds a fixed number of entries and drops the one used longest ago. It is asked often because it tests data structures, edge cases and whether you can say what you would change for real traffic.

## How it works

The usual demand is that `get` and `set` take constant time on average. A textbook answer joins a hash map to a doubly linked list. In JavaScript a `Map` remembers insertion order, so deleting a key and setting it again moves it to the newest end, and the first key is the oldest.

Save this as `lru.mjs`:

```js
export function createCache({ limit, ttl = Infinity, now = Date.now }) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be 1 or more');
  if (typeof ttl !== 'number' || !(ttl > 0)) throw new RangeError('ttl must be a number above 0');
  const entries = new Map();
  let oldest = entries.keys(); // one iterator, kept between evictions
  const evict = () => {
    let next = oldest.next();
    if (next.done) next = (oldest = entries.keys()).next();
    entries.delete(next.value);
  };
  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      entries.delete(key);
      if (now() >= entry.expires) return undefined;
      entries.set(key, entry); // now the newest
      return entry.value;
    },
    set(key, value) {
      entries.delete(key); // an update must not evict a neighbour
      if (entries.size >= limit) evict();
      entries.set(key, { value, expires: now() + ttl });
    },
    delete: (key) => entries.delete(key),
    get size() { return entries.size; },
  };
}
```

Save this as `lru-check.mjs`:

```js
import { createCache } from './lru.mjs';

let time = 0;
const cache = createCache({ limit: 2, ttl: 100, now: () => time });
cache.set('a', 1);
cache.set('b', 0);
cache.get('a'); // a is now newer than b
cache.set('c', 3); // so b goes
console.log(cache.get('a'), cache.get('b'), cache.get('c'), cache.size);
cache.set('a', 10); // update while full
console.log(cache.get('c'), cache.size);
time = 100;
console.log(cache.get('a'), cache.size);
```

It prints:

```text
1 undefined 3 2
3 2
undefined 1
```

Why keep one iterator? Asking `entries.keys().next()` afresh on every eviction looks the same, but in Node 24 a new iterator has to step over the places left by deleted keys, so evictions got slower as the cache grew when this was measured. The kept iterator has already passed them.

`undefined` means a miss, so this cache cannot store `undefined`. A stored `0` still works because the code tests the entry, not the value.

## Where it breaks in production

### A scan empties it

A job that reads every key once pushes out the keys people use. Real stores offer other policies, such as least frequently used.

### Entries are not equal

A limit by count ignores that one value is a thousand times larger. Limit by size when values vary.

### Expired entries take up room

This version removes them only when asked for, or when they become the oldest. Sweep from time to time if memory matters.

### Many requests miss at once

When a popular key expires, every request goes to the source together. Keep the promise in the cache so callers share one load, and add some randomness to expiry so that many keys do not expire together.

Redis does not keep an exact order. Its LRU is an approximation that samples keys, to save memory.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Map for order | Short and clear | Tied to one language's guarantee |
| Linked list and map | Explicit and portable | More code and more bugs |
| Expiry on read | No timers | Dead entries linger |
| Approximate eviction | Cheaper at scale | Sometimes evicts the wrong key |

## Interview questions

### Why delete before set? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Setting an existing key keeps its old position, and updating while full would otherwise evict another entry for no reason.

**Follow-ups**

- What does `get` change?

**Red flags**

- Sorting by timestamp on every eviction.

</details>

### Add expiry. What are the cases? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Expired on read is a miss and is removed, an update resets the time, and the size and eviction rules still hold. Inject the clock so it can be tested.

**Follow-ups**

- Should a read extend the life?

**Red flags**

- One timer per entry with no cleanup.

</details>

### Ten servers each have this cache. What goes wrong? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** They disagree after a change, each misses separately and memory is spent ten times. Decide how stale is acceptable, invalidate by event or short expiry, or move to a shared store, and protect the source from a cold start.

**Follow-ups**

- How do you avoid a stampede after a restart?

**Red flags**

- Assuming invalidation is instant.

</details>

## Practise

**Exercise.** Add `getOrLoad(key, load)` so many callers asking for a missing key share one call to `load`. A failed load must not be cached.

**Expected result.** Ten concurrent calls run `load` once and all get the value. After a rejected load, the next call tries again.
