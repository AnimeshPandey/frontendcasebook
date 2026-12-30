---
title: "Deque: the largest value in every window"
description: "Keep only the values that can still be the largest. Predict, trace, put the lines in order, then write the rolling maximum in your browser."
order: 20
checked: 2026-12-30
lesson: deque
sources:
  - name: "NIST Dictionary of Algorithms: deque"
    url: https://xlinux.nist.gov/dads/HTML/deque.html
  - name: "MDN: Array.prototype.shift"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/shift
  - name: "MDN: Math.max"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/max
  - name: "Prometheus: histograms and summaries"
    url: https://prometheus.io/docs/practices/histograms/
related:
  - coding/sliding-window
  - dsa/monotonic-stack
  - dsa/sliding-window
---

## In brief

A monitoring page drew, for each point on a latency chart, the slowest request among the last samples. It looked through the whole window again for every point. With a short window it was instant. With a long one the tab stopped responding. The story is made up.

```js
function windowMax(values, size) {
  const out = [];
  for (let start = 0; start + size <= values.length; start += 1) {
    let best = -Infinity;
    for (let i = start; i < start + size; i += 1) best = Math.max(best, values[i]);
    out.push(best);
  }
  return out;
}
```

Most of that reading is wasted. Once a slow request arrives, every faster one before it can never be the slowest again, because it leaves the window first.

## How it works

A deque is a queue you can change at both ends. Keep in it the positions of the values that could still be the largest, in order, with the largest at the front. A new value removes the smaller ones from the back. The front is removed when it falls out of the window. JavaScript has no deque type, so an array with a `head` index does the job.

### Predict

This version keeps one running best. The values are 9, 4, 3 and 5 and the window holds two. Does it return `[9,4,5]`, `[9,9,9]` or `[9,5,5]`?

```js
function windowMax(values, size) {
  const out = [];
  let best = -Infinity;
  for (let i = 0; i < values.length; i += 1) {
    best = Math.max(best, values[i]);
    if (i >= size - 1) out.push(best);
  }
  return out;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns [9,9,9]. Nothing removes the 9 after it leaves the window. The code has to know where each candidate is, and which one is next.

</details>

### Trace it

The values are 5, 3, 4, 2, 1 and 6 and the window holds three. After each value, how many positions are kept and what is at the front?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next value | Positions kept | Value at the front |
|---|---|---|
| 5 | 1 | 5 |
| 3 | 2 | 5 |
| 4 | 2 | 5 |
| 2 | 2 | 4 |
| 1 | 3 | 4 |
| 6 | 1 | 6 |

</details>

### Read a solution

```js
function windowMax(values, size) {
  const out = [];
  // Positions, with their values falling from front to back.
  const queue = [];
  let head = 0;
  for (let i = 0; i < values.length; i += 1) {
    // A smaller value can never win again.
    while (queue.length > head && values[queue[queue.length - 1]] <= values[i]) queue.pop();
    queue.push(i);
    // The front has left the window.
    if (queue[head] <= i - size) head += 1;
    if (i >= size - 1) out.push(values[queue[head]]);
  }
  return out;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
function windowMax(values, size) {
const queue = [];
for (let i = 0; i < values.length; i += 1) {
queue.push(i);
if (i >= size - 1) out.push(values[queue[head]]);
return out;
if (queue[head] < i - size) head += 1;
const out = [];
let head = 0;
while (queue.length > head && values[queue[queue.length - 1]] <= values[i]) queue.pop();
if (queue[head] <= i - size) head += 1;
}
}
queue.push(values[i]);
```

</div>

### Why it works

The queue holds positions whose values fall from front to back. A new value makes every smaller or equal one before it useless: they leave the window sooner and are not larger.

So the front is the largest still worth keeping. When its position has left the window it is dropped, and the next one takes over.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| The front is kept one step too long | `windowMax([5,3,4,2,1], 3)` | `[5,4,4]` | `[5,5,4]` |
| `if` in place of `while` at the back | `windowMax([2,1,3], 3)` | `[3]` | `[2]` |
| Drops from the back past the front | `windowMax([3,1,5], 1)` | `[3,1,5]` | `[3,1,undefined]` |
| Starts reporting one step late | `windowMax([9,4,3,5], 2)` | `[9,4,5]` | `[4,5]` |

### What it costs

Each position goes in once and comes out at most once, so the work does not depend on the window size. This version only moves a marker past old entries at the front, so on an endless stream trim the array now and then.

The counts use random values and a window half as long as the list. Each number is how many times a value was read to compare it.

| Values | Deque | Scan each window |
|---|---|---|
| 1,000 | 3,972 | 250,500 |
| 2,000 | 7,958 | 1,001,000 |
| 4,000 | 15,960 | 4,002,000 |

## Where it breaks in production

- **Spreading a large window.** `Math.max(...values)` passes every value as an argument, and MDN warns that it fails when there are too many.
- **Time windows.** "The last five minutes" is not a number of items. Drop from the front by timestamp.
- **Storing values, not positions.** It works only if you keep equal values and compare each one that leaves the window with the front. Positions are simpler.
- **A queue that keeps its past.** With a `head` index the array still holds what was dropped. In a long running stream, cut it now and then.

## Trade-offs

| Way | Cost per value | Use when |
|---|---|---|
| Scan the window | The window size | The window is small |
| Deque of candidates | Constant on average | A rolling largest or smallest |
| Heap with late removal | Grows slowly with the heap | You need more than the single largest |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The smallest in each window | Drop larger values instead | `windowMax([5,3,4,2,1], 3)` | `[3,2,1]` |
| Where the largest is | Report the position | `windowMax([5,3,4,2,1], 3)` | `[0,2,2]` |
| Answers before the first window is full | Report from the start | `windowMax([9,4,3,5], 2)` | `[9,9,4,5]` |

### When to use something else

- The window is a few items: scan it.
- You need the median or the third largest: a sorted structure or two heaps.
- You only need the largest so far: one variable.

## Interview questions

### Give the maximum of every window of k values. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep a deque of positions whose values fall from front to back. For each new value, pop smaller ones from the back, push it, drop the front if it has left, then read the front. Each position enters and leaves once, so the whole pass is linear.

**Follow-ups**

- Also give the minimum.
- The values arrive as a stream with no end.

**Red flags**

- Calls it O(nk) and stops there.
- Cannot say how an old value leaves the deque.

</details>

### Why is there a loop inside a loop, and is it still linear? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The inner loop only removes positions, and each position can be removed once. Across the whole run it does at most as many removals as there are values.

**Follow-ups**

- What input makes one step expensive?
- What is the most the deque can hold?

**Red flags**

- Says two loops means quadratic.

</details>

### How would you chart the peak of the last minute? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The same deque, keyed by time. Push each sample with its timestamp, pop smaller ones from the back, and drop from the front anything older than a minute before reading it. If samples can arrive late, I would hold them for a set allowance and feed them in time order.

**Follow-ups**

- Samples arrive out of order.
- A million series at once.

**Red flags**

- Keeps every sample and sorts each time.

</details>

### Show the slowest response of the last five minutes, updating as requests finish. What do you keep? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A queue of time and duration with durations falling from front to back. A new request removes the shorter ones from the back, and entries older than five minutes leave the front. I also expire on read, or a quiet service keeps showing an old peak. At a high rate I keep one largest value for each second instead, about three hundred numbers, and scan them. The answer is exact to the second, and a late report just updates its own second.

**Follow-ups**

- The series keeps falling. How long does the queue get?
- What changes if you need the 99th percentile?

**Red flags**

- Scans every request on each update.
- Forgets to expire when no requests arrive.

</details>

### The same peak is needed across 200 servers for an alert. How do you combine them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each server sends its largest value for each short period, and the centre takes the largest of those. That is exact, because the largest of the largest is the largest. It would not be true of percentiles: those need the histograms added up first. I mark a period as incomplete while servers are missing, decide how long the alert waits for them, and count servers that stop reporting as a problem of their own.

**Follow-ups**

- A server's clock is wrong by a minute. What happens?
- How long may the alert lag, and what sets that?

**Red flags**

- Averages percentiles from the servers.
- Treats a missing server as a zero.

</details>

## Practise

**Exercise.** Write `windowMax(values, size)`. The last test has 300,000 falling values and a window of 150,000, so reading every window runs out of time.

Then write `longestWithin(readings, limit)`: the longest unbroken run whose highest and lowest differ by at most `limit`. It needs two deques.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same queue gives a rolling maximum on a chart, a peak over the last minute, and the next step of some dynamic programs.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### How many calls in the last moment (junior)

times lists when calls arrived, in milliseconds, never going backwards. Calls are handled in list order. For each call, count it and the earlier calls that arrived no more than window milliseconds before it. A later call does not count, even at the same time.

<details>
<summary>One solution</summary>

```js
function recentCalls(times, window) {
  let first = 0;
  return times.map((time, i) => {
    // Calls leave from the front in the order they came, so an index is queue enough.
    while (times[first] < time - window) first += 1;
    return i - first + 1;
  });
}
```

</details>

#### Take every k-th one from a circle (mid)

The names stand in a circle in the order given. Count k names starting from the first, remove the one you land on, and carry on counting from the next. Return the names in the order removed. k is at least 1, and there are at most 1,000 names.

<details>
<summary>One solution</summary>

```js
function removalOrder(names, k) {
  const queue = [...names];
  const out = [];
  // Front to back moves turn the circle. An index to the front saves shifting the array.
  let front = 0;
  while (front < queue.length) {
    const skips = (k - 1) % (queue.length - front);
    for (let i = 0; i < skips; i += 1) queue.push(queue[front++]);
    out.push(queue[front++]);
  }
  return out;
}
```

</details>

#### The first loss in every window (mid)

For each run of k neighbouring values, from left to right, return the first value in it that is below zero, or 0 when there is none. k is at least 1. There may be 200,000 values and k may be large.

<details>
<summary>One solution</summary>

```js
function firstNegatives(values, k) {
  // Positions of negative values still inside the window, oldest first.
  const negatives = [];
  let front = 0;
  const out = [];
  for (let i = 0; i < values.length; i += 1) {
    if (values[i] < 0) negatives.push(i);
    if (i < k - 1) continue;
    while (front < negatives.length && negatives[front] <= i - k) front += 1;
    out.push(front < negatives.length ? values[negatives[front]] : 0);
  }
  return out;
}
```

</details>

#### The best score with limited jumps (senior)

You start on the first square and must finish on the last, moving forward 1 to k squares at a time. Each square you land on, the first and last included, adds its value to your score. Return the highest score. There may be 200,000 squares and k may be large.

<details>
<summary>One solution</summary>

```js
function bestScore(values, k) {
  const best = [values[0]];
  // Positions that could still be the best place to jump from, best score first.
  const queue = [0];
  let front = 0;
  for (let i = 1; i < values.length; i += 1) {
    while (queue[front] < i - k) front += 1;
    best[i] = best[queue[front]] + values[i];
    while (queue.length > front && best[queue[queue.length - 1]] <= best[i]) queue.pop();
    queue.push(i);
  }
  return best[values.length - 1];
}
```

</details>

#### The fewest arrows to turn (staff)

rows is a list of strings of equal length, made of "R", "L", "D" and "U", each an arrow on a square pointing right, left, down or up. Walking follows the arrow of the square you are on. You may turn an arrow at a cost of 1. Return the lowest cost at which there is a walk from the top left square to the bottom right one.

<details>
<summary>One solution</summary>

```js
function fewestTurns(rows) {
  const height = rows.length;
  const width = rows[0].length;
  const moves = { R: [0, 1], L: [0, -1], D: [1, 0], U: [-1, 0] };
  const best = rows.map((row) => [...row].map(() => Infinity));
  best[0][0] = 0;
  // A double ended queue: a free move goes on the front and a paid one on the back, so squares come off
  // in order of cost. The front is an array used from its end, the back an array read from its start.
  const front = [[0, 0]];
  const back = [];
  let taken = 0;
  while (front.length || taken < back.length) {
    const [y, x] = front.length ? front.pop() : back[taken++];
    if (y === height - 1 && x === width - 1) return best[y][x];
    for (const [arrow, [dy, dx]] of Object.entries(moves)) {
      const ny = y + dy;
      const nx = x + dx;
      const step = rows[y][x] === arrow ? 0 : 1;
      if (ny < 0 || nx < 0 || ny >= height || nx >= width || best[ny][nx] <= best[y][x] + step) continue;
      best[ny][nx] = best[y][x] + step;
      (step ? back : front).push([ny, nx]);
    }
  }
  return -1;
}
```

</details>

</div>
