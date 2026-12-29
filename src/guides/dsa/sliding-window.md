---
title: "Sliding window: the busiest stretch"
description: "Find the most errors in any stretch of time without recounting. Predict, trace, order the lines, then write it and run the tests in the browser."
order: 1
checked: 2026-12-29
lesson: sliding-window
sources:
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
  - name: "Redis: rate limiting algorithms"
    url: https://redis.io/learn/howtos/ratelimiting
related:
  - coding/sliding-window
  - system-design/rate-limiter
  - system-design/metrics-monitoring
  - coding/concurrency-limit
---

## In brief

An error dashboard has a card: the most errors in any 60 seconds today. It was quick in review with 40 errors. On the day a service failed it received 200,000, and the tab froze.

```js
function busiest(times, span) {
  const counts = times.map((start) => times.filter((t) => t >= start && t - start < span).length);
  return Math.max(0, ...counts);
}
```

Each error starts a window, and every window reads the whole list again. Twice the errors is four times the work, on the main thread, where anything over 50 ms is a long task the reader can feel.

A sliding window reads each error twice at most: once when it enters on the right and once when it leaves on the left.

## How it works

### Predict

This version keeps two indexes. Errors arrive at seconds 0, 5, 10 and 15, and the span is 10. What does `busiest(times, 10)` return: 2, 3 or 4?

```js
function busiest(times, span) {
  let left = 0;
  let best = 0;
  for (let right = 0; right < times.length; right += 1) {
    while (times[right] - times[left] > span) left += 1;
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 3. With `>` the window keeps an error that is exactly 10 seconds old, so 0, 5 and 10 are counted together. A span of 10 seconds should hold two of them. The test must be `>=`.

</details>

### Trace it

Now with `>=`. Errors arrive at seconds 1, 2, 3, 8, 9, 10 and 11, and the span is 5. For each new error, say where the left index ends up and how many errors the window holds.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| New error at | Left index | In the window | Best so far |
|---|---|---|---|
| 1 | 0 | 1 | 1 |
| 2 | 0 | 2 | 2 |
| 3 | 0 | 3 | 3 |
| 8 | 3 | 1 | 3 |
| 9 | 3 | 2 | 3 |
| 10 | 3 | 3 | 3 |
| 11 | 3 | 4 | 4 |

</details>

### Read a solution

```js
function busiest(times, span) {
  // Remember where the window starts and the best size so far.
  let left = 0;
  let best = 0;
  // Take in one more error on the right.
  for (let right = 0; right < times.length; right += 1) {
    // Drop errors from the left until the window fits the span again.
    while (times[right] - times[left] >= span) left += 1;
    // The window is valid here, so measure it.
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

The `while` inside the `for` looks like two loops over everything. It is not: `left` only moves forward, so across the whole run it moves at most once for each error.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
while (times[right] - times[left] > span) left += 1;
}
for (let right = 0; right < times.length; right += 1) {
function busiest(times, span) {
}
best = Math.max(best, right - left + 1);
let best = 0;
best = Math.max(best, right - left);
return best;
while (times[right] - times[left] >= span) left += 1;
let left = 0;
```

</div>

## Where it breaks in production

- **The list is not sorted.** Events from several machines arrive out of order, and the left index never goes back. Sort first, or keep counts in time buckets.
- **The edge of the window.** Decide whether an event exactly one span old counts, write it down and test it.
- **The data does not fit.** Counting live means dropping old entries, or memory grows for as long as the program runs.
- **Negative numbers in a sum.** A window that shrinks while the total is too large assumes that adding an item never lowers the total. With negative numbers it can, and you need prefix sums.
- **Many servers.** Each one sees part of the traffic. A limit across servers needs a shared store, and Redis keeps the window as a sorted set or as counters.

## Trade-offs

| Way | Cost in time | Memory | Use when |
|---|---|---|---|
| Recount each window | Grows with the square | None extra | A handful of items |
| Sliding window over the list | One pass | Two numbers | The data is sorted and in memory |
| Keep the window in a queue | Constant per event, on average | The events in the window | Events arrive live |
| Count per time bucket | Constant per event | One number per bucket | Approximate answers at large volume |

The sum and the count move easily in and out of a window. A maximum does not: removing the largest item usually needs a queue that keeps candidates in order, or a heap.

## Interview questions

### How do you know a problem is a sliding window? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It asks for the best or a count over a contiguous run, and growing the run only pushes it one way towards breaking the rule, so shrinking from the left can repair it. Fixed length runs are the simplest case.

**Follow-ups**

- What if the numbers can be negative?
- What if the items need not be next to each other?

**Red flags**

- Applies it to a subsequence that skips items.
- Cannot say what makes the window invalid.

</details>

### The loop has a while inside a for. What is its complexity? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Linear. The inner loop moves the left index, which never goes back, so over the whole run it moves at most as many times as there are items. I count total moves, not the nesting.

**Follow-ups**

- What would make it quadratic?
- What does `shift` on an array cost here?

**Red flags**

- Says quadratic because of the nesting.

</details>

### Errors now arrive from fifty servers. What changes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Order is no longer given and no process sees everything. I count per second in each server, send the counts to one place and slide the window over the buckets, accepting a delay and saying how late an event may be before it is dropped.

**Follow-ups**

- How do you handle a server whose clock is wrong?
- What do you show while late data is still coming?

**Red flags**

- Assumes events arrive in time order.
- Sends every raw event to one machine without sizing it.

</details>

## Practise

**Exercise.** Write `busiest` and run the tests. One of them has 200,000 errors, so the recounting version runs out of time.

Then write the live version, `createCounter(span)`. Errors arrive one at a time, for days. It returns a function that takes the time of a new error and returns how many are in the last span seconds. It must not keep errors it no longer needs.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box. In the second, three tests pass. They check the counts and cannot see memory, so check yourself that dropped errors are removed from what you keep.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`longestRead(authors, k)`. authors says who wrote each post in a feed, in order. Return the length of the longest run of neighbouring posts that has at most k different authors. There can be 200,000 posts, and k can be large.

</div>

The same two indexes limit requests per minute, shrink a long series for a chart and find the longest run of healthy checks.
