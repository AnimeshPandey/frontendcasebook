---
title: "Heaps: keep the largest few"
description: "Follow the slowest requests in a live stream without sorting it again. Predict, trace, order the lines, then write it in your browser."
order: 9
checked: 2026-12-29
lesson: heaps
sources:
  - name: "Node.js source: priority_queue.js, a binary heap"
    url: https://github.com/nodejs/node/blob/main/lib/internal/priority_queue.js
  - name: "Node.js source: timers.js"
    url: https://github.com/nodejs/node/blob/main/lib/internal/timers.js
related:
  - coding/heaps
  - coding/top-k
  - dsa/which-pattern
---

## In brief

A live dashboard marks a request as slow when it is at or above the tenth slowest seen so far. Each time a request arrived, it added the time to a list and sorted the whole list. After a busy hour the tab could not keep up with the stream. The story is made up.

```js
function kthSlowest(times, k) {
  const all = [];
  return times.map((time) => {
    all.push(time);
    all.sort((a, b) => b - a);
    return all.length < k ? null : all[k - 1];
  });
}
```

Every arrival sorts everything seen so far, and the list only grows.

To know the tenth slowest you need only the ten slowest. Keep those, with the smallest of them easy to reach. A heap does exactly that.

## How it works

A heap is a tree in which no child is smaller than its parent, so the smallest value is at the top. It fits in an array: the children of place i are at 2i+1 and 2i+2. Node.js keeps its lists of timers, one list for each delay, in a binary heap.

### Predict

This version keeps only k times and reads the first of them as the smallest. With the times 1, 2, 5, 3 and k of 2, what does it return: `[null,1,2,3]`, `[null,1,5,5]` or `[null,1,2,5]`?

```js
function kthSlowest(times, k) {
  const top = [];
  return times.map((time) => {
    if (top.length < k) top.push(time);
    else if (time > top[0]) top[0] = time;
    return top.length < k ? null : top[0];
  });
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[null,1,5,5]`. The 5 is written where the smallest was, so the first place no longer holds the smallest. The 3 is then turned away. After a replacement the smallest must be brought back to the front.

</details>

### Trace it

The times 40, 10, 70, 30, 90 and 20 arrive and k is 3. After each one, how many times are kept and what is the smallest of them?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next time | Times kept | Smallest kept |
|---|---|---|
| 40 | 1 | 40 |
| 10 | 2 | 10 |
| 70 | 3 | 10 |
| 30 | 3 | 30 |
| 90 | 3 | 40 |
| 20 | 3 | 40 |

</details>

### Read a solution

```js
function kthSlowest(times, k) {
  // The smallest of the values kept is always at place 0.
  const heap = [];
  const swap = (a, b) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  // Move a new value up past larger parents.
  const rise = (at) => {
    while (at > 0 && heap[at] < heap[(at - 1) >> 1]) {
      swap(at, (at - 1) >> 1);
      at = (at - 1) >> 1;
    }
  };
  // Move the top value down past its smaller child.
  const sink = (at) => {
    let least = at;
    for (const child of [2 * at + 1, 2 * at + 2]) if (heap[child] < heap[least]) least = child;
    if (least === at) return;
    swap(at, least);
    sink(least);
  };
  // Keep the k largest. Their smallest is the k-th slowest.
  return times.map((time) => {
    if (heap.length < k) rise(heap.push(time) - 1);
    else if (time > heap[0]) {
      heap[0] = time;
      sink(0);
    }
    return heap.length < k ? null : heap[0];
  });
}
```

The heap holds at most k values and its smallest is the k-th slowest. A time no larger than that changes nothing and costs one comparison.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
};
heap[0] = time;
});
function kthSlowest(times, k) {
while (at > 0 && heap[at] < heap[(at - 1) >> 1]) {
};
if (least === at) return;
return times.map((time) => {
sink(0);
}
const heap = [];
swap(at, (at - 1) >> 1);
const sink = (at) => {
swap(at, least);
if (heap.length < k) rise(heap.push(time) - 1);
}
while (at > 0 && heap[at] > heap[(at - 1) >> 1]) {
const swap = (a, b) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
at = (at - 1) >> 1;
let least = at;
sink(least);
else if (time > heap[0]) {
return heap.length < k ? null : heap[0];
else if (time < heap[0]) {
const rise = (at) => {
}
for (const child of [2 * at + 1, 2 * at + 2]) if (heap[child] < heap[least]) least = child;
```

</div>

### Why it works

One sentence is true after every arrival: the heap holds the k largest times seen so far, and the smallest of them is at place 0.

Once k are kept, a time no larger than place 0 cannot change which values the k largest are, so it is dropped. A larger one does belong, and the time at place 0 is the one it pushes out.

The second half of the sentence is what `rise` and `sink` protect. No child may be smaller than its parent. Every place has a chain of parents up to place 0, so nothing in the array is smaller than what sits there. `sink` swaps with the smaller child for that reason: the child that moves up becomes the parent of the other one.

### Mistakes that look right

Each row changes one thing in the solution above.

| The change | Call | Should give | Gives |
|---|---|---|---|
| The new top never sinks | `kthSlowest([1,2,5,3], 2)` | `[null,1,2,3]` | `[null,1,5,5]` |
| A smaller time replaces the top | `kthSlowest([1,2,5,3], 2)` | `[null,1,2,3]` | `[null,1,1,1]` |
| `sink` compares children with `>` | `kthSlowest([40,10,70,30,90,20], 3)` | `[null,null,10,30,40,40]` | `[null,null,10,70,90,90]` |
| `rise` moves up one level only | `kthSlowest([5,6,7,1], 4)` | `[null,null,null,1]` | `[null,null,null,5]` |

The last one passes every test with k of 3 or less, because a heap that small is only two levels deep. One of the tests below uses k of 4 to catch it.

### What it costs

A heap of k has about log k levels, and one arrival walks at most one path through them. So n arrivals cost about n log k, and memory is k values.

These are counts, taken by running both versions on random times with k of 10. Each number is how many times a time was read to compare it.

| Times | Heap of ten | Sort on every arrival |
|---|---|---|
| 1,000 | 2,415 | 1,029,972 |
| 2,000 | 4,512 | 4,068,032 |
| 4,000 | 8,593 | 16,152,560 |

Twice the times costs the heap about twice as much and the sort about four times as much. With random times most arrivals are turned away after one comparison. Times that only rise are the hard case, where each one replaces the top and sinks.

## Where it breaks in production

- **The wrong way up.** To keep the k largest you need the smallest on top. A heap with the largest on top cannot tell you which one to drop.
- **Comparing the wrong thing.** A queue of jobs compares times, then something that breaks ties, or jobs due together run in no promised order.
- **A percentile is not a fixed k.** The 99th percentile of a growing stream needs a k that grows with it. Services use histograms or sketches for that.
- **Removing from the middle.** Cancelling a job means finding it. Keep each entry's place up to date, or mark it cancelled and skip it at the top.

## Trade-offs

| Way | Cost per arrival | Memory | Use when |
|---|---|---|---|
| Keep everything, sort each time | Grows faster than the stream | Everything | Never on a live stream |
| Keep everything, sort once at the end | One sort in all | Everything | The answer is needed once |
| A sorted list of k | Up to k moves | k | k is small and you want them in order |
| A heap of k | About log k | k | k is large, or arrivals are fast |
| A histogram | One addition | Fixed | Percentiles, where near is good enough |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The k-th fastest | Turn all three comparisons round, so the largest is on top | `kthSlowest([1,2,5,3], 2)` | `[null,2,2,2]` |
| The k values, largest first | Return a sorted copy of the heap | `kthSlowest([1,2,5,3], 2)` | `[[1],[2,1],[5,2],[5,3]]` |

The k most common words use the same heap: count in a map first, then compare the counts. A running median needs two heaps, one for each half, kept within one item of each other in size.

### When to use something else

- All the values are in memory and you need the answer once: sort them. For a single position, a selection algorithm such as quickselect does less work on average.
- k is close to n and you need the answer once: the heap saves little, so sort.
- You must find or remove any item, not only the top: keep a map from item to its place in the heap, or use a balanced tree.
- You need a percentile of a growing stream: count into buckets.

## Interview questions

### Find the k largest of a million numbers. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep a heap of k with the smallest on top. Each number larger than the top replaces it and sinks. That is about n log k time and k memory, and it works on a stream. If all the numbers are in memory and I need the answer once, a sort is simpler and a selection algorithm is faster on average.

**Follow-ups**

- Why the smallest on top and not the largest?
- What changes if k is close to n?

**Red flags**

- Sorts inside the loop.
- Assumes JavaScript has a built in heap.

</details>

### Merge many sorted log files into one. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I put the first line of each file in a heap, take the smallest, write it, and push the next line from the same file. Memory is one line per file, so the files can be larger than memory. Merging in pairs works too and needs no heap.

**Follow-ups**

- One file is not sorted. What happens?
- There are 10,000 files and a limit on open ones. What do you do?

**Red flags**

- Reads everything into one array and sorts it.

</details>

### Schedule many delayed jobs in one process. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A heap ordered by due time, and one timer set for the top. Adding a job that is due sooner resets the timer. The jobs are lost on restart, so for work that matters they belong in a database or a queue with a due time, and the heap is only a cache of the next few.

**Follow-ups**

- How do you cancel a job?
- Two processes read the same due job. What stops it running twice?

**Red flags**

- One timer per job with no thought about restarts.

</details>

### The dashboard now wants the tenth slowest in the last five minutes, not since the start. What changes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A heap of ten is no longer enough. When a slow request ages out, its replacement is one that was turned away earlier, so in the worst case I have to keep every request in the window. I would keep them in arrival order to know what expires, and in an ordered structure to know the tenth slowest, such as a balanced tree, or two heaps with expired items skipped when they reach the top. If a near answer will do, one histogram per second, added together over five minutes, costs far less.

**Follow-ups**

- What is the memory now, in terms of the request rate?
- What happens in a quiet five minutes with only three requests?

**Red flags**

- Keeps ten values and evicts them by age.
- Rebuilds the list from the start on every arrival.

</details>

### Each of 200 servers keeps its own ten slowest requests. How do you get the fleet's ten slowest, and its 99th percentile? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For the ten slowest, merge the 200 lists and keep ten. This is exact, because a request in the fleet's ten slowest is also in the ten slowest of its own server. Percentiles do not combine that way: the average of 200 99th percentiles is not the fleet's. I would have each server send a histogram with the same bucket edges, add the counts and read the percentile from the total, knowing the answer is only as fine as the bucket it falls in. Then I would ask how late a server may report and what the dashboard shows when one is missing.

**Follow-ups**

- How do you choose the bucket edges?
- One server takes a hundred times the traffic. Does anything change?

**Red flags**

- Averages percentiles.
- Sends every request to one place without asking about the volume.

</details>

## Practise

**Exercise.** Write `kthSlowest` and run the tests. The last one has 200,000 times and a k of 50,000, so sorting again on each arrival runs out of time.

Then write `firstJobs(queues)`. Each queue is a list of job start times already in order. Return all the start times in one list, in order.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All seven tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`assign(count, jobs)`. There are count servers, numbered from 0, all free at time 0. Each job is [arrives, takes], and jobs are listed in the order they arrive. A job goes to the server with the earliest free time, the lowest number on a tie, and starts once it has arrived and that server is free. Return the server number for each job. There can be 200,000 jobs and 100,000 servers.

</div>

The same heap picks the next timer to run, merges sorted logs and finds the closest matches in a search.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Take the most urgent job (junior)

actions is a list of ["add", priority, name] and ["take"]. A smaller priority number is more urgent, and jobs with the same priority leave in the order they arrived. Return the result of each take: a name, or null when nothing is waiting.

<details>
<summary>One solution</summary>

```js
function heapBy(before) {
  const items = [];
  return {
    size: () => items.length,
    top: () => items[0],
    push(item) {
      let at = items.push(item) - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (!before(item, items[parent])) break;
        items[at] = items[parent];
        at = parent;
      }
      items[at] = item;
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        let at = 0;
        for (;;) {
          let child = 2 * at + 1;
          if (child >= items.length) break;
          if (child + 1 < items.length && before(items[child + 1], items[child])) child += 1;
          if (!before(items[child], last)) break;
          items[at] = items[child];
          at = child;
        }
        items[at] = last;
      }
      return top;
    },
  };
}

function serve(actions) {
  // Priority first, then the order of arrival, so equal priorities stay in line.
  const waiting = heapBy((a, b) => a[0] - b[0] < 0 || (a[0] === b[0] && a[1] < b[1]));
  const taken = [];
  let arrived = 0;
  for (const [what, priority, name] of actions) {
    if (what === 'add') waiting.push([priority, arrived++, name]);
    else taken.push(waiting.size() ? waiting.pop()[2] : null);
  }
  return taken;
}
```

</details>

#### The cheapest way to merge files (mid)

Merging two files costs their combined size and gives one file of that size. sizes lists the files. Return the smallest total cost of merging them all into one.

<details>
<summary>One solution</summary>

```js
function mergeCost(sizes) {
  const heap = [];
  const push = (value) => {
    let at = heap.push(value) - 1;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (heap[parent] <= value) break;
      heap[at] = heap[parent];
      at = parent;
    }
    heap[at] = value;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let at = 0;
      for (;;) {
        let child = 2 * at + 1;
        if (child >= heap.length) break;
        if (heap[child + 1] < heap[child]) child += 1;
        if (heap[child] >= last) break;
        heap[at] = heap[child];
        at = child;
      }
      heap[at] = last;
    }
    return top;
  };
  sizes.forEach(push);
  let cost = 0;
  while (heap.length > 1) {
    const pair = pop() + pop();
    cost += pair;
    push(pair);
  }
  return cost;
}
```

</details>

#### The most searched terms (mid)

searches lists what people searched for, each term in lower case letters. Return the k terms searched most often, most often first. Terms with the same count go in alphabetical order. If there are fewer than k different terms, return them all.

<details>
<summary>One solution</summary>

```js
function heapBy(before) {
  const items = [];
  return {
    size: () => items.length,
    top: () => items[0],
    push(item) {
      let at = items.push(item) - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (!before(item, items[parent])) break;
        items[at] = items[parent];
        at = parent;
      }
      items[at] = item;
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        let at = 0;
        for (;;) {
          let child = 2 * at + 1;
          if (child >= items.length) break;
          if (child + 1 < items.length && before(items[child + 1], items[child])) child += 1;
          if (!before(items[child], last)) break;
          items[at] = items[child];
          at = child;
        }
        items[at] = last;
      }
      return top;
    },
  };
}

function topTerms(searches, k) {
  const counts = new Map();
  for (const term of searches) counts.set(term, (counts.get(term) ?? 0) + 1);
  // The weakest of the best k sits on top, ready to be replaced.
  const best = heapBy((a, b) => a[1] < b[1] || (a[1] === b[1] && a[0] > b[0]));
  for (const entry of counts) {
    best.push(entry);
    if (best.size() > k) best.pop();
  }
  const out = [];
  while (best.size()) out.push(best.pop()[0]);
  return out.reverse();
}
```

</details>

#### The median after every value (senior)

Return the median of the values seen so far after each one arrives. With an even number of values the median is the mean of the middle two. The tests are small, but aim for much less work per value than sorting or shifting a whole list.

<details>
<summary>One solution</summary>

```js
function heapBy(before) {
  const items = [];
  return {
    size: () => items.length,
    top: () => items[0],
    push(item) {
      let at = items.push(item) - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (!before(item, items[parent])) break;
        items[at] = items[parent];
        at = parent;
      }
      items[at] = item;
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        let at = 0;
        for (;;) {
          let child = 2 * at + 1;
          if (child >= items.length) break;
          if (child + 1 < items.length && before(items[child + 1], items[child])) child += 1;
          if (!before(items[child], last)) break;
          items[at] = items[child];
          at = child;
        }
        items[at] = last;
      }
      return top;
    },
  };
}

function medians(values) {
  // The lower half with its largest on top, the upper half with its smallest on top.
  const low = heapBy((a, b) => a > b);
  const high = heapBy((a, b) => a < b);
  return values.map((value) => {
    if (!low.size() || value <= low.top()) low.push(value);
    else high.push(value);
    if (low.size() > high.size() + 1) high.push(low.pop());
    else if (high.size() > low.size()) low.push(high.pop());
    return low.size() > high.size() ? low.top() : (low.top() + high.top()) / 2;
  });
}
```

</details>

#### The shortest window that heard from everyone (staff)

Each list holds the times one service reported, in rising order, and none is empty. Return [start, end] of the shortest span of time that holds at least one report from every list. If several are equally short, return the earliest.

<details>
<summary>One solution</summary>

```js
function heapBy(before) {
  const items = [];
  return {
    size: () => items.length,
    top: () => items[0],
    push(item) {
      let at = items.push(item) - 1;
      while (at > 0) {
        const parent = (at - 1) >> 1;
        if (!before(item, items[parent])) break;
        items[at] = items[parent];
        at = parent;
      }
      items[at] = item;
    },
    pop() {
      const top = items[0];
      const last = items.pop();
      if (items.length) {
        let at = 0;
        for (;;) {
          let child = 2 * at + 1;
          if (child >= items.length) break;
          if (child + 1 < items.length && before(items[child + 1], items[child])) child += 1;
          if (!before(items[child], last)) break;
          items[at] = items[child];
          at = child;
        }
        items[at] = last;
      }
      return top;
    },
  };
}

function window(lists) {
  // One report from each list. The earliest is on top, and the latest is kept beside the heap.
  const front = heapBy((a, b) => a[0] < b[0]);
  let high = -Infinity;
  lists.forEach((list, i) => {
    front.push([list[0], i, 0]);
    high = Math.max(high, list[0]);
  });
  let best = null;
  for (;;) {
    const [low, i, at] = front.pop();
    if (!best || high - low < best[1] - best[0]) best = [low, high];
    if (at + 1 === lists[i].length) return best;
    front.push([lists[i][at + 1], i, at + 1]);
    high = Math.max(high, lists[i][at + 1]);
  }
}
```

</details>

</div>
