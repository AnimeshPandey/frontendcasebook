---
title: "Deque: the largest value in every window"
description: "Keep only the values that can still be the largest. Predict, trace, put the lines in order, then write the rolling maximum in your browser."
order: 20
checked: 2026-12-29
lesson: deque
sources:
  - name: "NIST Dictionary of Algorithms: deque"
    url: https://xlinux.nist.gov/dads/HTML/deque.html
  - name: "MDN: Array.prototype.shift"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/shift
  - name: "MDN: Math.max"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/max
related:
  - coding/sliding-window
  - dsa/monotonic-stack
  - dsa/sliding-window
---

## In brief

A monitoring page drew, for each point on a latency chart, the slowest request among the last samples. It looked through the whole window again for every point. With a short window it was instant. With a long one the tab stopped responding.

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

## Practise

**Exercise.** Write `windowMax(values, size)`. The last test has 300,000 falling values and a window of 150,000, so reading every window runs out of time.

Then write `longestWithin(readings, limit)`: the longest unbroken run whose highest and lowest differ by at most `limit`. It needs two deques.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same queue gives a rolling maximum on a chart, a peak over the last minute, and the next step of some dynamic programs.
