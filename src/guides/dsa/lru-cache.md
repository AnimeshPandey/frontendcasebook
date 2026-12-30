---
title: "LRU cache: forget what was used longest ago"
description: "Keep a cache to a fixed size by dropping what nobody has touched. Predict, trace, order the lines, then write it in your browser."
order: 10
checked: 2026-12-30
lesson: lru-cache
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "ECMAScript: Map.prototype.set"
    url: https://tc39.es/ecma262/multipage/keyed-collections.html#sec-map.prototype.set
  - name: "Redis: key eviction"
    url: https://redis.io/docs/latest/develop/reference/eviction/
  - name: "MySQL: making the buffer pool scan resistant"
    url: https://dev.mysql.com/doc/refman/8.4/en/innodb-performance-midpoint_insertion.html
related:
  - coding/lru-cache
  - dsa/maps-and-sets
  - backend/caching-and-stampedes
---

## In brief

A mail app keeps recently opened messages in memory, and drops the one opened longest ago when the cache is full. It remembered the order in an array and moved a key to the end on every use. With a few hundred messages it was fine. With a large offline mailbox, scrolling stuttered. The story is made up.

```js
function cacheReads(capacity, actions) {
  const values = new Map();
  const order = [];
  const read = [];
  for (const [kind, key, value] of actions) {
    if (kind === 'get' && !values.has(key)) {
      read.push(null);
      continue;
    }
    if (order.includes(key)) order.splice(order.indexOf(key), 1);
    order.push(key);
    if (kind === 'set') values.set(key, value);
    else read.push(values.get(key));
    if (order.length > capacity) values.delete(order.shift());
  }
  return read;
}
```

Every use searches the whole order list for the key and closes the gap it leaves, so each action costs as much as the cache is large.

A `Map` already remembers the order its keys were added in. Delete a key and set it again and it goes to the end, so the first key is always the one used longest ago.

## How it works

LRU means least recently used. The cache needs two things fast: find a value by key, and know which key to drop. A `Map` gives both.

### Predict

This version relies on that order. The cache holds 2. It sets 1, sets 2, sets 1 again with a new value, sets 3 and then reads 1. What does it return: `[11]`, `[null]` or `[10]`?

```js
function cacheReads(capacity, actions) {
  const cache = new Map();
  const read = [];
  for (const [kind, key, value] of actions) {
    if (kind === 'set') {
      cache.set(key, value);
      if (cache.size > capacity) cache.delete(cache.keys().next().value);
    } else read.push(cache.get(key) ?? null);
  }
  return read;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[null]`. Setting a key that is already there changes its value and leaves it where it was. So 1 was still the oldest and was dropped. Delete the key first, then set it, and it moves to the end.

</details>

### Trace it

The cache holds 3. The actions are set 1, set 2, set 3, get 1, set 4 and set 3. After each one, which key is the oldest and which is the newest?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next action | Oldest key | Newest key |
|---|---|---|
| set 1 | 1 | 1 |
| set 2 | 1 | 2 |
| set 3 | 1 | 3 |
| get 1 | 2 | 1 |
| set 4 | 3 | 4 |
| set 3 | 1 | 3 |

</details>

### Read a solution

```js
function cacheReads(capacity, actions) {
  // The order of the keys is the order of use.
  const cache = new Map();
  // Delete and set moves the key to the end.
  const use = (key, value) => {
    cache.delete(key);
    cache.set(key, value);
    // The first key has been left the longest.
    if (cache.size > capacity) cache.delete(cache.keys().next().value);
  };
  const read = [];
  for (const [kind, key, value] of actions) {
    // A write is a use, and so is a read that finds something.
    if (kind === 'set') use(key, value);
    else if (cache.has(key)) {
      read.push(cache.get(key));
      use(key, cache.get(key));
    } else read.push(null);
  }
  return read;
}
```

The check is `cache.has`, not the value. A stored 0 or an empty string is a value like any other.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
if (cache.size > capacity) cache.delete(cache.keys().next().value);
}
for (const [kind, key, value] of actions) {
function cacheReads(capacity, actions) {
read.push(cache.get(key));
cache.delete(key);
}
};
if (cache.size >= capacity) cache.delete(cache.keys().next().value);
if (kind === 'set') use(key, value);
const cache = new Map();
use(key, cache.get(key));
cache.set(key, value);
return read;
const read = [];
use(key, value);
else if (cache.has(key)) {
const use = (key, value) => {
} else read.push(null);
```

</div>

### Why it works

A `Map` returns its keys in the order they were added. Deleting a key and setting it again moves it to the end. So the key at the front is always the one used longest ago, and that is the one to drop.

Both a read and a write count as use, which is why both go through the same small function.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Sets without deleting first | `cacheReads(2, [["set",1,10],["set",2,20],["set",1,11],["set",3,30],["get",1],["get",2]])` | `[11,null]` | `[null,20]` |
| A read does not count as use | `cacheReads(2, [["set",1,10],["set",2,20],["get",1],["set",3,30],["get",1],["get",2]])` | `[10,10,null]` | `[10,null,20]` |
| Evicts from the wrong end | `cacheReads(2, [["set",1,10],["set",2,20],["set",3,30],["get",3],["get",1]])` | `[30,null]` | `[null,10]` |
| Tests the value, not whether the key exists | `cacheReads(1, [["set",1,0],["get",1]])` | `[0]` | `[null]` |

The last one passes until a stored value is 0 or empty text.

### What it costs

Each action is a fixed number of map operations, whatever the size of the cache. Memory is one entry for each item held.

The counts come from filling a cache with half as many places as there are keys, then reading at random. Each number is the map operations on one side, and the items searched past or shifted on the other. Finding the first key is not counted, and in Node its cost can grow with the cache.

| Keys | Map in use order | Array of keys in use order |
|---|---|---|
| 1,000 | 5,524 | 1,008,351 |
| 2,000 | 11,028 | 4,014,303 |
| 4,000 | 22,188 | 16,160,975 |

## Where it breaks in production

- **Asking for the first key afresh.** In Node, a new iterator has to step over the places left by deleted keys, so evictions slow as the cache grows. A large cache keeps one iterator, as in the [coding round version](/guides/coding/lru-cache/).
- **Entries of different sizes.** A hundred thumbnails and a hundred videos are not the same memory. Limit by bytes when sizes differ.
- **Old data.** A cache that only drops when full can show a value for days. Give entries a lifetime too.
- **One big scan.** Reading every item once pushes out everything useful. Some caches count how often a key is used as well.
- **Many callers, one missing key.** They all fetch it at once. Keep the pending promise in the cache.
- **Exact order costs memory.** Redis approximates LRU by sampling a few keys and dropping the one idle longest.

## Trade-offs

| Way | Cost per use | Use when |
|---|---|---|
| Array of keys, moved on each use | Grows with the cache | The cache is tiny |
| A `Map`, delete and set | Lookups stay quick; asking for the first key afresh slows as the cache grows | Most JavaScript code, small and medium caches |
| Map plus a doubly linked list | The same at any size | A language without an ordered map, or an interview that asks |
| Sample and drop the oldest | Small and fixed | Very large shared caches |
| Expire by time only | None on reads | Freshness matters more than size |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| First in, first out | Do not delete before setting | `cacheReads(2, [["set",1,10],["set",2,20],["get",1],["set",3,30],["get",1],["get",2]])` | `[10,null,20]` |
| Drop the most recently used | Evict the key just before the new one | `cacheReads(2, [["set",1,10],["set",2,20],["set",3,30],["get",1],["get",2]])` | `[10,null]` |

Dropping the most recent sounds odd, but it suits a job that reads a list larger than the cache over and over.

### When to use something else

- Entries go out of date: give each a time to live, whatever the order of use.
- Items differ a lot in size: limit the total size, not the count.
- A job reads many keys once: least recently used throws out everything useful, so keep a small trial area or count frequency.

## Interview questions

### Design a cache with get and set in constant time. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A hash map from key to node, and a doubly linked list in order of use. A use unlinks the node and puts it at the front, and eviction removes the node at the back. In JavaScript a `Map` keeps insertion order, so delete and set does the same with far less code. I say that, then build whichever they want.

**Follow-ups**

- Why is the list doubly linked?
- What if reads vastly outnumber writes?

**Red flags**

- Finds the oldest entry by looking at every timestamp.
- Forgets that a read counts as a use.

</details>

### When is LRU the wrong policy? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When scans read many items once, when a few keys are hot but touched in bursts, and when items differ greatly in cost to fetch. Then I look at how often as well as how recently, or weigh cost and size. I would decide from a trace of real keys and compare hit rates.

**Follow-ups**

- How would you measure the hit rate of a policy you have not shipped?
- What does a low hit rate cost besides speed?

**Red flags**

- Picks a policy with no idea of the access pattern.

</details>

### The cache is shared by several servers. What changes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It moves to a cache service, or each server keeps its own and they disagree. With a shared one I set a memory limit and an eviction policy, choose lifetimes, decide what happens on a write, and plan for the service being slow or empty.

**Follow-ups**

- What happens to the database when the cache restarts?
- How do you invalidate one user's entries?

**Red flags**

- Assumes the cache is always there.

</details>

### After a release the cache hit rate falls from 90% to 30%. What do you check? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I look at what changed in the keys first: a timestamp in the key makes every request new, a new version starts the cache cold, and a locale splits each entry into several. Then the traffic: a new job that walks many records pushes the useful ones out. Then size and lifetime settings, and whether instances restart often enough that the cache is always cold. I would break the hit rate down by kind of key, because one noisy kind can hide behind the average.

**Follow-ups**

- How would you have caught this before the release?
- The keys are right and the traffic is the same. What else?

**Red flags**

- Makes the cache bigger without finding the cause.
- Looks only at the overall hit rate.

</details>

### A popular entry expires and thousands of requests miss at the same moment. What do you build? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Let one request recompute and the rest wait for it or take the old value. In one process that is a shared promise per key. Across servers the usual answer is a lock with an expiry, so a crashed holder does not block forever. Serving the old value while refreshing is kinder than waiting, if the product can accept it being slightly old. I would add random jitter to lifetimes so entries written together do not expire together, and decide what happens when the recompute fails: keep the old value for a while and do not hammer the source.

**Follow-ups**

- The lock holder is slow, not dead. What happens when its lock expires?
- Which values may never be served stale?

**Red flags**

- Sets a longer lifetime and calls it solved.
- Has every waiting request retry at once.

</details>

## Practise

**Exercise.** Write `cacheReads` and run the tests. The last one has a cache of 60,000 keys, so searching an order list on every use runs out of time.

Then write `fresh(ttl, actions)`. Each action has a time first, in order of time. A value lasts `ttl` after it was set. Return what each get finds, or `null`.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

The same idea bounds an image cache, a memoised selector and the list of recently viewed items.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### A recently viewed list (junior)

views is a list of product names in the order they were opened. Return the last k different products, most recently opened first. Opening one again moves it to the front.

<details>
<summary>One solution</summary>

```js
function recent(views, k) {
  const seen = new Set();
  for (const name of views) {
    // Deleting first puts a repeat back at the newest end.
    seen.delete(name);
    seen.add(name);
  }
  return [...seen].reverse().slice(0, k);
}
```

</details>

#### A cache that counts bytes (mid)

A cache holds at most capacity bytes. reads is a list of [key, size], and a key always has the same size. A read of a cached key is a hit. Otherwise the item is added, after removing the least recently read items until it fits. An item larger than the whole capacity is not added and removes nothing. Return the number of hits.

<details>
<summary>One solution</summary>

```js
function hits(capacity, reads) {
  const cache = new Map();
  let used = 0;
  let count = 0;
  for (const [key, size] of reads) {
    if (cache.has(key)) {
      count += 1;
      cache.delete(key);
      cache.set(key, size);
      continue;
    }
    if (size > capacity) continue;
    while (used + size > capacity) {
      const [oldest, bytes] = cache.entries().next().value;
      cache.delete(oldest);
      used -= bytes;
    }
    cache.set(key, size);
    used += size;
  }
  return count;
}
```

</details>

#### Entries that must not be dropped (mid)

A cache holds at most capacity keys. Each action is ["read", key] or ["pin", key]. Reading a cached key makes it the most recently used. Reading an uncached key adds it, first removing the least recently used key that is not pinned if the cache is full. If every key is pinned, the new one is not added. Pinning a cached key keeps it from being removed; pinning an uncached one does nothing. Return the cached keys at the end, sorted.

<details>
<summary>One solution</summary>

```js
function cached(capacity, actions) {
  const loose = new Set();
  const pinned = new Set();
  for (const [what, key] of actions) {
    if (what === 'pin') {
      if (loose.delete(key)) pinned.add(key);
    } else if (loose.has(key)) {
      loose.delete(key);
      loose.add(key);
    } else if (!pinned.has(key)) {
      if (loose.size + pinned.size === capacity) {
        // Pinned keys live in their own set, so the oldest removable one is simply first.
        if (!loose.size) continue;
        loose.delete(loose.values().next().value);
      }
      loose.add(key);
    }
  }
  return [...pinned, ...loose].sort();
}
```

</details>

#### Protect what has been read twice (senior)

A cache has a trial part holding at most trial keys and a protected part holding at most kept keys, both at least 1. A read of an uncached key puts it in the trial part, dropping the least recently used trial key if that part is full. A read of a trial key moves it to the protected part; if that part is then over its limit, its least recently used key goes back to the trial part as its most recently used. There is always room, because the key just promoted left a space. A read of a protected key makes it most recently used. Return how many reads were hits.

<details>
<summary>One solution</summary>

```js
function hits(trial, kept, reads) {
  const fresh = new Set();
  const safe = new Set();
  let count = 0;
  const oldest = (set) => set.values().next().value;
  const toTrial = (key) => {
    if (fresh.size === trial) fresh.delete(oldest(fresh));
    fresh.add(key);
  };
  for (const key of reads) {
    if (safe.has(key)) {
      count += 1;
      safe.delete(key);
      safe.add(key);
    } else if (fresh.has(key)) {
      count += 1;
      fresh.delete(key);
      safe.add(key);
      if (safe.size > kept) {
        const demoted = oldest(safe);
        safe.delete(demoted);
        // The key just promoted left a space, so nothing has to be dropped.
        fresh.add(demoted);
      }
    } else toTrial(key);
  }
  return count;
}
```

</details>

#### Drop the least often used (staff)

A cache holds at most capacity keys and counts how often each cached key has been read since it was added, starting at 1. Reading an uncached key adds it, first removing the key with the lowest count if the cache is full. Among equal counts, remove the one read longest ago. A removed key starts again at 1. Return the keys removed, in order. capacity is at least 1. The tests are small, but aim not to search every cached key each time one has to go.

<details>
<summary>One solution</summary>

```js
function removed(capacity, reads) {
  const count = new Map();
  // For each count, its keys with the longest unread first.
  const groups = new Map();
  const out = [];
  let lowest = 1;
  const put = (key, n) => {
    count.set(key, n);
    if (!groups.has(n)) groups.set(n, new Set());
    groups.get(n).add(key);
  };
  for (const key of reads) {
    if (count.has(key)) {
      const n = count.get(key);
      groups.get(n).delete(key);
      if (n === lowest && !groups.get(n).size) lowest = n + 1;
      put(key, n + 1);
    } else {
      if (count.size === capacity) {
        const victim = groups.get(lowest).values().next().value;
        groups.get(lowest).delete(victim);
        count.delete(victim);
        out.push(victim);
      }
      put(key, 1);
      lowest = 1;
    }
  }
  return out;
}
```

</details>

</div>
