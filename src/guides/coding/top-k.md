---
title: "Coding round: the most frequent items"
description: "Count, keep the best k in a small heap, break ties on purpose and know when an estimate is the right answer."
order: 8
checked: 2026-12-27
sources:
  - name: "Python: heapq"
    url: https://docs.python.org/3/library/heapq.html
  - name: "Redis: Top-K"
    url: https://redis.io/docs/latest/develop/data-types/probabilistic/top-k/
related:
  - system-design/rate-limiter
  - coding/concurrency-limit
---

## In brief

The prompt: from a log, return the ten most requested paths. Sorting all the counts works. The follow ups are about a great many distinct items, a stream that never ends and limited memory.

## How it works

Count into a map. Keep a heap of at most `k` entries with the weakest on top, and replace the top when a stronger one arrives. Counting takes one step for each event. The heap then costs about the number of distinct items times the logarithm of `k`.

JavaScript has no heap built in. Save this as `top-k.mjs`:

```js
// Is a weaker than b? A lower count loses. On a tie the later name loses.
const weaker = (a, b) => a[1] < b[1] || (a[1] === b[1] && a[0] > b[0]);

export function topK(items, k) {
  const counts = new Map();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  const heap = []; // the weakest of the best k sits at index 0
  for (const entry of counts) {
    if (heap.length < k) {
      heap.push(entry);
      up(heap);
    } else if (k > 0 && weaker(heap[0], entry)) {
      heap[0] = entry;
      down(heap);
    }
  }
  return heap.sort((a, b) => (weaker(a, b) ? 1 : -1));
}

function up(heap) {
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (!weaker(heap[i], heap[parent])) return;
    [heap[i], heap[parent]] = [heap[parent], heap[i]];
    i = parent;
  }
}

function down(heap) {
  let i = 0;
  for (;;) {
    let low = i;
    for (const child of [2 * i + 1, 2 * i + 2]) {
      if (child < heap.length && weaker(heap[child], heap[low])) low = child;
    }
    if (low === i) return;
    [heap[i], heap[low]] = [heap[low], heap[i]];
    i = low;
  }
}
```

Save this as `top-k-check.mjs`:

```js
import { topK } from './top-k.mjs';

const log = '/c /b /a /c /b /a /d /a'.split(' ');
console.log(JSON.stringify(topK(log, 2)));
console.log(JSON.stringify(topK(log, 10)));
console.log(JSON.stringify(topK(log, 0)));
```

It prints:

```text
[["/a",3],["/b",2]]
[["/a",3],["/b",2],["/c",2],["/d",1]]
[]
```

The heap saves sorting, not memory: the counts still hold every distinct item. Say this before you are asked.

## Where it breaks in production

### Too many distinct keys

Paths with ids or random strings make the map grow without end. Normalise keys first.

### The stream never ends

All time counts hide what is happening now. Count in time windows and drop old ones.

### Many machines

The top ten of each machine can miss an item that is eleventh everywhere. Send each item's count to one owner, or merge counts before ranking.

### One client can skew it

Anyone can inflate a path by requesting it. Count per user where that matters.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Sort everything | Shortest code | Work on items you throw away |
| Heap of k | Less work when k is small | More code |
| Exact counts | Correct | Memory grows with distinct items |
| Estimate | Small, fixed memory | Can be wrong |

Redis offers an estimating structure, Top-K, for finding frequent items in a stream. Python's `heapq` documentation notes that `nlargest` does best for small `n`, and that sorting is better for large ones.

## Interview questions

### Why is the weakest on top? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A new item only has to beat the weakest of the current best. With it on top the check is immediate and the replacement costs a few swaps.

**Follow-ups**

- What if `k` is larger than the number of items?

**Red flags**

- A heap of every item with no reason given.

</details>

### Two items tie for tenth place. Which do you return? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Whatever the caller needs, chosen on purpose and stable between runs: by name here. Otherwise a dashboard flickers and tests fail now and then.

**Follow-ups**

- How would you return all the ties?

**Red flags**

- Depending on the order items happened to arrive.

</details>

### Do it for billions of events a day on limited memory. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what an error costs. If estimates are fine, use a fixed size sketch per time window and state what it can get wrong. If money depends on it, partition by key, count exactly and merge, and accept the cost and delay.

**Follow-ups**

- How would you check the estimate against the truth?

**Red flags**

- An exact answer in one process's memory.

</details>

## Practise

**Exercise.** Count only the last sixty seconds, using one map of counts for each second and an `add(item, second)` and `top(k, now)` pair.

**Expected result.** An item seen only 61 seconds ago is not in the result, and after the first minute memory stops growing while the same items keep arriving.
