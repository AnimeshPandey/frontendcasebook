---
title: "Greedy: when the obvious choice is safe"
description: "Take the best looking choice and never go back, once you can say why that is safe. Predict, trace, order the lines, then write it in your browser."
order: 19
checked: 2026-12-30
lesson: greedy
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
  - name: "NIST Dictionary of Algorithms: greedy algorithm"
    url: https://xlinux.nist.gov/dads/HTML/greedyalgo.html
  - name: "PostgreSQL: range types and exclusion constraints"
    url: https://www.postgresql.org/docs/current/rangetypes.html
related:
  - coding/intervals
  - dsa/merge-intervals
  - dsa/backtracking
---

## In brief

A booking page for a shared test phone accepted as many requests as could fit. It tried every combination of accept and refuse. It was quick in the demo, and on a busy release week the page stopped responding. The story is made up.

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

### Why it works

Take any best set of meetings and swap its first one for the meeting that ends soonest of all. The new one ends no later, so nothing else in the set starts to clash, and the count stays the same.

So taking the earliest end is never a mistake. What is left is the same problem, with the meetings that start once it has ended.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Takes the earliest start first | `mostBookings([[1,10],[2,3],[4,5]])` | `2` | `1` |
| Takes the shortest first | `mostBookings([[1,5],[4,7],[6,10]])` | `2` | `1` |
| Refuses a meeting that starts as another ends | `mostBookings([[1,2],[2,3]])` | `2` | `1` |
| Forgets when the room is free again | `mostBookings([[1,4],[2,5]])` | `1` | `2` |

Ordering by start or by length sounds as reasonable as ordering by end. Only a counterexample tells them apart.

### What it costs

One sort and one pass, so the time grows a little faster than the number of meetings.

The counts use meetings that never clash, which gives trying every choice the most to try. They are handed over in a shuffled order, so both ways have to sort them. Each number is how many times a time was used in a comparison or a subtraction.

| Meetings | Sort by end | Try every choice |
|---|---|---|
| 10 | 61 | 2,078 |
| 14 | 101 | 32,826 |
| 18 | 135 | 524,368 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Meetings may not even touch | Require a start after the end | `mostBookings([[1,2],[2,3]])` | `1` |
| Which meetings were booked | Keep each one taken | `mostBookings([[1,10],[2,3],[4,5]])` | `[[2,3],[4,5]]` |
| How many must be turned away | Subtract from the total | `mostBookings([[1,10],[2,3],[4,5]])` | `1` |

### When to use something else

- Meetings are worth different amounts: dynamic programming.
- Every meeting must be held: count how many overlap at once to find the number of rooms.
- Requests are answered one by one as they arrive: no rule can be sure of the most bookings, because it cannot see what comes next.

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

### Each booking now has a price and you want the most money. Does the same rule work? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. One long booking worth 100 can overlap two short ones worth 1 each, and taking the earliest end picks the two. Sorting by price, or by price for each hour, also has counterexamples. I sort by end and keep, for each booking, the best total up to it: either the best without it, or its price plus the best among those that end by its start, which I find with a binary search. To list the chosen bookings I walk back through those decisions.

**Follow-ups**

- What changes if the room needs cleaning after each booking?
- What changes with two rooms?

**Red flags**

- Sorts by price and takes what fits.
- Claims a greedy order without trying to break it.

</details>

### Requests for one room arrive all day and each must be answered at once. What can you promise? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not the largest number of bookings, because the rule needs the whole list. I would say so, and answer in arrival order, so a confirmed booking is never taken back. If the business wants fuller rooms, that is a product choice: collect requests until a cut off and assign them together, or hold some hours back. Either way the database must refuse overlaps, for instance with an exclusion constraint on the time range, because two requests can arrive together.

**Follow-ups**

- How would a waiting list work?
- Who is allowed to move a confirmed booking?

**Red flags**

- Cancels confirmed bookings to fit more in.
- Checks for overlap and then inserts, with nothing to stop a second request in between.

</details>

## Practise

**Exercise.** Write `mostBookings` and run the tests. The last one has 60 requests, so trying every combination runs out of time.

Then write `fewestChecks(windows)`: the fewest moments that put one health check inside every window.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

The same pattern fits the most jobs on one worker, places the fewest checks and builds compression codes.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### The most items for the money (junior)

prices is a list of whole number prices above zero, and budget is a whole number, zero or more. Each item can be bought once. Return the largest number of items that can be bought without spending more than budget.

<details>
<summary>One solution</summary>

```js
function mostItems(prices, budget) {
  // Cheapest first: swapping any bought item for a cheaper one never costs more.
  let left = budget;
  let count = 0;
  for (const price of [...prices].sort((a, b) => a - b)) {
    if (price > left) break;
    left -= price;
    count += 1;
  }
  return count;
}
```

</details>

#### The fewest trips, two parcels at a time (mid)

weights lists the weights of parcels, each a whole number above zero and at most limit, which is a whole number too. A trip carries one or two parcels with a total weight of at most limit. Return the fewest trips that carry them all.

<details>
<summary>One solution</summary>

```js
function fewestTrips(weights, limit) {
  const sorted = [...weights].sort((a, b) => a - b);
  let light = 0;
  let trips = 0;
  // The heaviest parcel must travel. Take the lightest with it if they fit together.
  for (let heavy = sorted.length - 1; heavy >= light; heavy -= 1) {
    if (heavy > light && sorted[light] + sorted[heavy] <= limit) light += 1;
    trips += 1;
  }
  return trips;
}
```

</details>

#### The fewest jumps to the end (senior)

reach has at least one entry, each a whole number, zero or more. reach[i] is the furthest you may jump forward from position i. Shorter jumps are allowed. You start at position 0. Return the fewest jumps that get you to the last position, or -1 when it cannot be reached. There may be 200,000 positions.

<details>
<summary>One solution</summary>

```js
function fewestHops(reach) {
  let jumps = 0;
  // The last position reachable with the jumps counted so far, and with one more.
  let end = 0;
  let far = 0;
  for (let i = 0; i < reach.length - 1; i += 1) {
    far = Math.max(far, i + reach[i]);
    if (i === end) {
      if (far <= i) return -1;
      jumps += 1;
      end = far;
    }
  }
  return jumps;
}
```

</details>

#### Cut a log without splitting a user (senior)

log is a string of lower case letters, one for each event, naming the user who caused it. Cut it into as many pieces as possible so that all the events of one user are in the same piece. Return the length of each piece, in order.

<details>
<summary>One solution</summary>

```js
function pieces(log) {
  const last = new Map();
  [...log].forEach((user, i) => last.set(user, i));
  const out = [];
  let start = 0;
  let end = 0;
  for (let i = 0; i < log.length; i += 1) {
    // The piece cannot close before the last event of every user in it.
    end = Math.max(end, last.get(log[i]));
    if (i === end) {
      out.push(end - start + 1);
      start = i + 1;
    }
  }
  return out;
}
```

</details>

#### Finish the most tasks on time (staff)

Each task is [days, due], both whole numbers above zero: it takes that many days of work and counts only if it is finished by the end of day due. Work starts at the beginning of day 1, one task at a time, and a task that is skipped costs nothing. Return the largest number of tasks that can count. There may be 100,000 tasks.

<details>
<summary>One solution</summary>

```js
function mostOnTime(tasks) {
  // A heap of the days of the chosen tasks, longest on top.
  const heap = [];
  const push = (days) => {
    let i = heap.push(days) - 1;
    for (let up = (i - 1) >> 1; i > 0 && heap[up] < days; i = up, up = (i - 1) >> 1) heap[i] = heap[up];
    heap[i] = days;
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (let child = 1; child < heap.length; i = child, child = 2 * i + 1) {
        if (child + 1 < heap.length && heap[child + 1] > heap[child]) child += 1;
        if (heap[child] <= last) break;
        heap[i] = heap[child];
      }
      heap[i] = last;
    }
    return top;
  };
  let spent = 0;
  // Earliest due first. When the newest does not fit, give up the longest chosen so far:
  // the count stays as high and the most time is freed.
  for (const [days, due] of [...tasks].sort((a, b) => a[1] - b[1])) {
    push(days);
    spent += days;
    if (spent > due) spent -= pop();
  }
  return heap.length;
}
```

</details>

</div>
