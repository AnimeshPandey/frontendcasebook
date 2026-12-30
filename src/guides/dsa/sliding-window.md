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

An error dashboard has a card: the most errors in any 60 seconds today. It was quick in review with 40 errors. On the day a service failed it received 200,000, and the tab froze. The story is made up.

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

### Why it works

When the loop reaches an error, `left` points at the oldest error that is less than one span older. The count between them is the answer for windows ending there.

`left` never needs to go back. The times are in order, so an error too old for this one is too old for every later one. Take away the order and the method is wrong.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| `>=` written as `>` | `busiest([0,5,10,15], 10)` | `2` | `3` |
| The `+ 1` is left out | `busiest([5], 60)` | `1` | `0` |
| The times are subtracted the other way round | `busiest([1,2,3,8,9,10,11], 5)` | `4` | `7` |
| The window is counted before it is shrunk | `busiest([0,100], 10)` | `1` | `2` |

### What it costs

Both indexes only move forward, so the loop takes at most 2n steps however the errors are bunched. Memory is two numbers besides the list.

The counts come from running both versions on one error a second with a span of 60. Each number is how many times a time was read.

| Errors | Sliding window | Recount from every error |
|---|---|---|
| 1,000 | 3,880 | 3,001,000 |
| 2,000 | 7,880 | 12,002,000 |
| 4,000 | 15,880 | 48,004,000 |

The `while` inside the `for` does not make it quadratic: the `while` runs at most n times in the whole loop, not on each turn.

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Errors exactly one span apart to count together | Compare with `>` | `busiest([0,5,10,15], 10)` | `3` |
| Only the largest count, nothing about the current window | `if` in place of `while` | `busiest([1,2,3,8,9,10,11], 5)` | `4` |
| The count and when that window began | Record `times[left]` when the best improves | `busiest([1,2,3,8,9,10,11], 5)` | `[4,8]` |

The second row surprises people. With `if`, the window stops shrinking and slides along at the size of the best found so far. It grows only when a larger one exists, so the maximum is right. The current window is no longer the real one, so do not use it for anything else.

### When to use something else

- The events are not in time order: sort first, or count into buckets as they arrive.
- A near answer is enough at high volume: one counter per second, summed over the last 60.
- The condition is not one that only gets worse as the window grows. A limit on a sum with negative numbers in it is not like that, and needs prefix sums instead.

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

### Now count the distinct users who hit an error in any 60 seconds. What do you keep? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The same window, plus a map from user to how many of their errors are inside it. Adding an event raises the user's count, and dropping one lowers it and deletes the user at zero. The size of the map is the number of distinct users now. Each event is added once and removed once, so it is still one pass. Memory is the events in the window. If there are too many and a near count will do, I would keep a HyperLogLog per second and merge the last 60.

**Follow-ups**

- Why can you not remove a user from a plain set when one of their events leaves?
- The same event is delivered twice. Does it matter here?

**Red flags**

- Builds a new set for every window.
- Deletes the user as soon as any one of their events expires.

</details>

### Design an alert for more than 100 errors in any 60 seconds across 500 servers, where events can arrive minutes late. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** First I would agree whose clock counts: the time the error happened, because arrival time turns a network delay into a false burst. Each server or stream processor counts into one second buckets, and the alert adds the last 60. Late events force a choice between alerting fast and alerting on complete data, so I would alert on what has arrived, keep buckets open for a set time, and when a late event changes one, check every 60 second window that holds it, not only the latest. I would also say what happens to events later than that. Delivery is often at least once, so counts need an id to skip repeats or a stated tolerance. Each source should report every second, even a zero, and I would alert when the reports stop, or a dead server looks like a healthy one.

**Follow-ups**

- How wrong can one second buckets be at the edge of a window?
- The alert fires, clears and fires again every few seconds. What do you change?

**Red flags**

- Uses arrival time without saying so.
- Sends every error to one process and keeps them all in memory.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### A moving average (junior)

A chart smooths a noisy series. Return the average of each run of n neighbouring readings, in order, so there is one result for every full run. Do not add up each run from the start.

<details>
<summary>One solution</summary>

```js
function smoothed(readings, n) {
  const out = [];
  let sum = 0;
  for (let i = 0; i < readings.length; i += 1) {
    sum += readings[i];
    if (i >= n) sum -= readings[i - n];
    if (i >= n - 1) out.push(sum / n);
  }
  return out;
}
```

</details>

#### Longest visit with no page twice (mid)

pages lists the pages of one session in order. Return the length of the longest unbroken run in which no page appears twice.

<details>
<summary>One solution</summary>

```js
function longestFresh(pages) {
  const seenAt = new Map();
  let left = 0;
  let best = 0;
  pages.forEach((page, right) => {
    if (seenAt.has(page)) left = Math.max(left, seenAt.get(page) + 1);
    seenAt.set(page, right);
    best = Math.max(best, right - left + 1);
  });
  return best;
}
```

</details>

#### The longest healthy stretch, forgiving a few failures (mid)

checks holds true for each health check that passed and false for each that failed. Return the length of the longest unbroken stretch that has no more than k failures in it.

<details>
<summary>One solution</summary>

```js
function healthy(checks, k) {
  let left = 0;
  let failures = 0;
  let best = 0;
  for (let right = 0; right < checks.length; right += 1) {
    if (!checks[right]) failures += 1;
    while (failures > k) {
      if (!checks[left]) failures -= 1;
      left += 1;
    }
    best = Math.max(best, right - left + 1);
  }
  return best;
}
```

</details>

#### Shortest stretch that touches every service (senior)

log lists which service wrote each line, in order. needed lists services with no repeats. Return [start, end], the first and last positions of the shortest unbroken stretch that holds every needed service, or null when there is none. If two are equally short, return the earlier one.

<details>
<summary>One solution</summary>

```js
function cover(log, needed) {
  const count = new Map(needed.map((name) => [name, 0]));
  let missing = count.size;
  let left = 0;
  let best = null;
  log.forEach((name, right) => {
    if (count.has(name)) {
      if (count.get(name) === 0) missing -= 1;
      count.set(name, count.get(name) + 1);
    }
    while (missing === 0 && left <= right) {
      if (!best || right - left < best[1] - best[0]) best = [left, right];
      const out = log[left];
      if (count.has(out)) {
        count.set(out, count.get(out) - 1);
        if (count.get(out) === 0) missing += 1;
      }
      left += 1;
    }
  });
  return best;
}
```

</details>

#### Replay two rate limits at once (staff)

You are checking what new limits would have done. requests is a list of { at, client } in rising order of at, in seconds. A request at time t is refused when its client already has perClient accepted requests after t - window, or when all clients together already have overall accepted requests after t - window. A refused request counts towards neither limit. Return the positions of the refused requests.

<details>
<summary>One solution</summary>

```js
function refused(requests, perClient, overall, window) {
  // A queue of accepted times that forgets what has left the window.
  const queue = () => ({ times: [], first: 0 });
  const held = (q, at) => {
    while (q.first < q.times.length && q.times[q.first] <= at - window) q.first += 1;
    return q.times.length - q.first;
  };
  const everyone = queue();
  const clients = new Map();
  const out = [];
  requests.forEach(({ at, client }, i) => {
    if (!clients.has(client)) clients.set(client, queue());
    const own = clients.get(client);
    if (held(own, at) >= perClient || held(everyone, at) >= overall) {
      out.push(i);
      return;
    }
    own.times.push(at);
    everyone.times.push(at);
  });
  return out;
}
```

</details>

</div>
