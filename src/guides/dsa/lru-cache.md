---
title: "LRU cache: forget what was used longest ago"
description: "Keep a cache to a fixed size by dropping what nobody has touched. Predict, trace, order the lines, then write it in your browser."
order: 10
checked: 2026-12-29
lesson: lru-cache
sources:
  - name: "MDN: Map"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map
  - name: "ECMAScript: Map.prototype.set"
    url: https://tc39.es/ecma262/multipage/keyed-collections.html#sec-map.prototype.set
  - name: "Redis: key eviction"
    url: https://redis.io/docs/latest/develop/reference/eviction/
related:
  - coding/lru-cache
  - dsa/maps-and-sets
  - backend/caching-and-stampedes
---

## In brief

A mail app keeps recently opened messages in memory, and drops the one opened longest ago when the cache is full. It remembered the order in an array and moved a key to the end on every use. With a few hundred messages it was fine. With a large offline mailbox, scrolling stuttered.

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

## Practise

**Exercise.** Write `cacheReads` and run the tests. The last one has a cache of 100,000 keys, so searching an order list on every use runs out of time.

Then write `fresh(ttl, actions)`. Each action has a time first, in order of time. A value lasts `ttl` after it was set. Return what each get finds, or `null`.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

The same idea bounds an image cache, a memoised selector and the list of recently viewed items.
