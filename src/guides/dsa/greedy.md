---
title: "Greedy: when the obvious choice is safe"
description: "Take the best looking choice and never go back, once you can say why that is safe. Predict, trace, order the lines, then write it in your browser."
order: 19
checked: 2026-12-29
lesson: greedy
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
  - name: "NIST Dictionary of Algorithms: greedy algorithm"
    url: https://xlinux.nist.gov/dads/HTML/greedyalgo.html
related:
  - coding/intervals
  - dsa/merge-intervals
  - dsa/backtracking
---

## In brief

A booking page for a shared test phone accepted as many requests as could fit. It tried every combination of accept and refuse. It was quick in the demo, and on a busy release week the page stopped responding.

```js
function mostBookings(requests) {
  const sorted = [...requests].sort((a, b) => a[0] - b[0]);
  const best = (i, free) => {
    if (i === sorted.length) return 0;
    const [start, end] = sorted[i];
    const skip = best(i + 1, free);
    return start >= free ? Math.max(skip, 1 + best(i + 1, end)) : skip;
  };
  return best(0, -Infinity);
}
```

Every request can double the number of combinations.

One choice is always safe: accept the request that ends first. Swap it in for the first request of any best answer and nothing is lost, because it ends no later. So take it, drop what clashes and repeat, never looking back.

## How it works

A greedy method makes one choice at each step and keeps it. It is only right when a swapping argument like the one above holds. Coins of 1, 3 and 4 show the other case: to make 6, taking the largest first gives 4, 1 and 1, while 3 and 3 is better.

### Predict

This version takes requests in the order they start. The requests are 1 to 10, 2 to 3 and 4 to 5. How many does it accept: `1`, `2` or `3`?

```js
function mostBookings(requests) {
  const byStart = [...requests].sort((a, b) => a[0] - b[0]);
  let taken = 0;
  let free = 0;
  for (const [start, end] of byStart) {
    if (start >= free) {
      taken += 1;
      free = end;
    }
  }
  return taken;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It accepts 1. The long request starts first and blocks both short ones, which together were worth two. Take requests in the order they end.

</details>

### Trace it

In order of end time the requests are 1 to 3, 2 to 5, 4 to 7, 6 to 9 and 8 to 10. After each, how many are taken and from when is the phone free?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next request | Taken | Free from |
|---|---|---|
| 1 to 3 | 1 | 3 |
| 2 to 5 | 1 | 3 |
| 4 to 7 | 2 | 7 |
| 6 to 9 | 2 | 7 |
| 8 to 10 | 3 | 10 |

</details>

### Read a solution

```js
function mostBookings(requests) {
  // Earliest end first.
  const byEnd = [...requests].sort((a, b) => a[1] - b[1]);
  let taken = 0;
  let free = -Infinity;
  for (const [start, end] of byEnd) {
    // It starts once the phone is free.
    if (start >= free) {
      taken += 1;
      // Busy until this one ends.
      free = end;
    }
  }
  return taken;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
function mostBookings(requests) {
let taken = 0;
for (const [start, end] of byEnd) {
taken += 1;
}
return taken;
const byEnd = [...requests].sort((a, b) => a[0] - b[0]);
const byEnd = [...requests].sort((a, b) => a[1] - b[1]);
let free = -Infinity;
if (start >= free) {
free = end;
}
}
if (start > free) {
```

</div>

## Where it breaks in production

- **The goal changes.** "As many bookings as possible" becomes "as many booked hours" or "important people first", and the rule that was safe no longer is. Weighted requests need dynamic programming.
- **Requests arrive one at a time.** Sorting by end needs them all. Accepting on arrival cannot promise the best.
- **Ends that touch.** Decide whether 2 to 3 and 3 to 4 clash, and write a test for it.
- **Fairness.** The best count can refuse the same team every week. Count that too, if it matters.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Try every combination | Doubles with each request | A dozen requests |
| Greedy by end time | One sort | Most requests, all worth the same |
| Dynamic programming | A sort and a pass with searches | Requests have different worth |

## Interview questions

### Book as many meetings as possible in one room. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Sort by end time and take each meeting that starts after the last one taken has ended. It is safe because the earliest ending meeting can replace the first meeting of any best schedule without creating a clash.

**Follow-ups**

- Why not sort by length?
- Meetings now have a value.

**Red flags**

- Sorts by start and does not try a counterexample.

</details>

### How many rooms do all these meetings need? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The answer is the most meetings running at once. Sort the starts and the ends, walk both, add one at a start and take one at an end, and keep the peak. A meeting ending as another starts frees the room first.

**Follow-ups**

- Also say which room each meeting gets.
- The meetings arrive as a stream.

**Red flags**

- Reuses the rule for one room and counts leftovers.

</details>

### Is greedy right for making change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not for every set of coins. With 1, 3 and 4, making 6 greedily uses three coins where two will do. Some coin systems are safe, but I would not assume it. For any set, dynamic programming over amounts gives the fewest coins.

**Follow-ups**

- How would you check a given coin set?
- The amount is very large.

**Red flags**

- Says greedy always works for money.

</details>

## Practise

**Exercise.** Write `mostBookings` and run the tests. The last one has 60 requests, so trying every combination runs out of time.

Then write `fewestChecks(windows)`: the fewest moments that put one health check inside every window.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

The same pattern fits the most jobs on one worker, places the fewest checks and builds compression codes.
