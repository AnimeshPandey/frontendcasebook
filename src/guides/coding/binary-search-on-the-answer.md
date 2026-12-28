---
title: "Coding round: binary search on the answer"
description: "When you cannot compute the best value directly but can test a value, search the range of answers. Boundaries, overflow and proof."
order: 12
checked: 2026-12-28
sources:
  - name: "Python: bisect"
    url: https://docs.python.org/3/library/bisect.html
  - name: "Google Research: nearly all binary searches are broken"
    url: https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/
related:
  - coding/sliding-window
  - system-design/capacity-estimates
  - system-design/job-scheduler
  - coding/sql-round
  - backend/indexes-and-query-plans
---

## In brief

Binary search works on more than sorted arrays. If some yes or no question is answered no for every small value and true for every large one, you can find the first true value in about thirty checks over a billion candidates. Capacity questions often have this shape.

## How it works

Write the search once: keep a range that must contain the first true value. Check the middle. If yes, the middle may be the answer, so `high = mid`. If no, it cannot, so `low = mid + 1`. Stop when the two meet.

Then write the check. In the sample it asks whether all jobs finish within the deadline at a given rate. Say out loud why it only changes once: a faster rate never needs more hours.

Save this as `search.mjs`.

```js
// The smallest number of workers that finishes every job, in order, within the deadline.
function firstTrue(low, high, ok) {
  // ok is false, then true. Returns the first true value in [low, high].
  while (low < high) {
    const mid = low + Math.floor((high - low) / 2);
    if (ok(mid)) high = mid;
    else low = mid + 1;
  }
  return low;
}

const hoursNeeded = (jobs, perHour) => jobs.reduce((sum, size) => sum + Math.ceil(size / perHour), 0);

function minimumRate(jobs, hours) {
  if (hours < jobs.length) return null; // one job takes at least one hour
  return firstTrue(1, Math.max(...jobs), (rate) => hoursNeeded(jobs, rate) <= hours);
}

console.log(minimumRate([3, 6, 7, 11], 8), minimumRate([30, 11, 23, 4, 20], 5), minimumRate([1, 1, 1], 2));
let calls = 0;
console.log(firstTrue(1, 1_000_000_000, (n) => (calls++, n >= 123_456_789)), 'found in', calls, 'checks');
```

It prints:

```text
4 30 null
123456789 found in 30 checks
```



## Where it breaks in production

- **A check that is not monotonic.** The search returns something and it means nothing. Argue monotonicity first.
- **No yes anywhere in the range.** The function returns `high` anyway. Check the upper bound or handle it.
- **An endless loop.** `low = mid` with a rounded down middle never moves. Match the rounding to the update.
- **Overflow.** In Java and C, `(low + high) / 2` can overflow. Joshua Bloch showed this in widely used library code. `low + (high - low) / 2` is safe.
- **A slow check.** Thirty runs of a heavy check is still heavy. Cache what does not depend on the value.

## Trade-offs

| Method | Time | Use when |
| --- | --- | --- |
| Binary search on the answer | Checks grow with the log of the range | A cheap yes or no check exists |
| Direct formula | Constant or linear | The relation can be solved |
| Try every value | Grows with the range | The range is tiny |

In Python, `bisect` does the search over a sorted sequence; for an answer range you can write the loop, as here.

## Interview questions

### How do you know binary search applies (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find a yes or no question about a candidate answer whose result flips once along the range. Name the range, argue the flip is single, then search for the boundary.

**Follow-ups**

- What is the range here, and why?

**Red flags**

- Trying it because the input is large.

</details>

### Your search hangs for some inputs. Where do you look (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The update and the rounding. If the middle rounds down and a branch sets `low` to the middle, a range of two never shrinks.

**Follow-ups**

- Which input shows it?

**Red flags**

- Adding an iteration cap and moving on.

</details>

### The real system retries failed jobs, so a faster rate can cause more failures. Does the method still hold (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not by itself: the check may no longer be monotonic. Model the load, search only the range where it is, or measure several rates and choose with a margin.

**Follow-ups**

- How would you check monotonicity with data?

**Red flags**

- Ignoring the retries.

</details>

## Practise

**Exercise.** In `minimumRate`, change `<= hours` to `< hours` and predict the first printed number.

**Expected result.** It prints 6 instead of 4, because it now asks to finish in fewer than 8 hours.
