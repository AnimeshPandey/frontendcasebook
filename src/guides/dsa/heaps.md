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

A live dashboard marks a request as slow when it is at or above the tenth slowest seen so far. Each time a request arrived, it added the time to a list and sorted the whole list. After a busy hour the tab could not keep up with the stream.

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

## Practise

**Exercise.** Write `kthSlowest` and run the tests. The last one has 200,000 times and a k of 50,000, so sorting again on each arrival runs out of time.

Then write `firstJobs(queues)`. Each queue is a list of job start times already in order. Return all the start times in one list, in order.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`assign(count, jobs)`. There are count servers, numbered from 0, all free at time 0. Each job is [arrives, takes], and jobs are listed in the order they arrive. A job goes to the server with the earliest free time, the lowest number on a tie, and starts once it has arrived and that server is free. Return the server number for each job. There can be 200,000 jobs and 100,000 servers.

</div>

The same heap picks the next timer to run, merges sorted logs and finds the closest matches in a search.
