---
title: "Quickselect: the k-th largest without sorting everything"
description: "Split around a pivot and keep only the side that can hold the answer. Predict, trace, put the lines in order, then write it in your browser."
order: 26
checked: 2026-12-30
lesson: quickselect
sources:
  - name: "NIST Dictionary of Algorithms: Select"
    url: https://xlinux.nist.gov/dads/HTML/select.html
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "MDN: Math.random"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
  - name: "PostgreSQL: ordered set aggregates"
    url: https://www.postgresql.org/docs/current/functions-aggregate.html
  - name: "Prometheus: histograms and summaries"
    url: https://prometheus.io/docs/practices/histograms/
related:
  - dsa/heaps
  - dsa/merge-sort
  - dsa/binary-search
---

## In brief

A latency dashboard showed one number: the time that one request in a hundred was slower than. To find it, the code took the largest sample out of the list, again and again, until it reached that rank. As traffic grew, the rank moved hundreds of places down, and each place cost another read of the whole list.

```js
function kthLargest(values, k) {
  const rest = [...values];
  const largest = () => rest.reduce((top, value) => (value > top ? value : top), -Infinity);
  for (let i = 1; i < k; i += 1) rest.splice(rest.indexOf(largest()), 1);
  return largest();
}
```

Sorting the list once would be far better. It still does more than the question needs, because it orders every value against every other one.

## How it works

Pick one value, the pivot, and split the rest into those above it, equal to it and below it. The sizes of the three parts say which one holds the k-th largest, so the other two can be thrown away. Repeat on what is left. Each value equal to the pivot takes a place of its own, so the equal part is counted and never searched again.

### Predict

This version counts the pivot once. The values are 9, 4, 4, 4 and 1, and k is 3. Does it return `4`, `1` or `9`?

```js
function kthLargest(values, k) {
  const pivot = values[values.length >> 1];
  const above = values.filter((value) => value > pivot);
  if (k <= above.length) return kthLargest(above, k);
  if (k === above.length + 1) return pivot;
  const below = values.filter((value) => value < pivot);
  return kthLargest(below, k - above.length - 1);
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 1. Only one copy of the pivot is counted, so the others are neither above nor below and drop out. The code has to count every value equal to the pivot.

</details>

### Trace it

The values are 5, 1, 9, 3, 7, 2, 8, 6 and 4, and k is 7. The pivot is always the value in the middle position of what is left. After each split, how many values are still in play, and which rank is still wanted?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Pivot | Values still in play | Rank still wanted |
|---|---|---|
| 7 | 6 | 4 |
| 2 | 4 | 4 |
| 6 | 3 | 3 |

</details>

### Read a solution

```js
function kthLargest(values, k) {
  // What is still in play, and the rank wanted within it.
  let pool = values;
  let rank = k;
  while (true) {
    const pivot = pool[pool.length >> 1];
    const above = pool.filter((value) => value > pivot);
    const below = pool.filter((value) => value < pivot);
    // Every copy of the pivot.
    const same = pool.length - above.length - below.length;
    if (rank <= above.length) {
      pool = above;
    } else if (rank > above.length + same) {
      // Everything ranked ahead is gone, so the rank moves down by as much.
      rank -= above.length + same;
      pool = below;
    } else {
      return pivot;
    }
  }
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
}
}
const same = pool.length - above.length - below.length;
} else if (rank > above.length + same) {
rank -= above.length + same;
while (true) {
let rank = k;
pool = above;
const pivot = pool[pool.length >> 1];
return pivot;
function kthLargest(values, k) {
} else {
if (rank <= above.length) {
rank -= above.length;
let pool = values;
const above = pool.filter((value) => value > pivot);
pool = below;
if (rank < above.length) {
const below = pool.filter((value) => value < pivot);
```

</div>

### Why it works

Every value above the pivot ranks ahead of every copy of it, and every value below ranks behind. So the sizes of the parts say where rank k lies. Throwing away a part that ranks ahead lowers the wanted rank by its size. Throwing away one that ranks behind changes nothing. For any k from 1 to the length, each pass either answers or removes at least the pivot, so the loop ends.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Forgets the copies of the pivot when lowering the rank | `kthLargest([9,4,4,4,1], 5)` | `1` | runs until stopped |
| `<` where `<=` belongs | `kthLargest([5,1,9,3,7], 3)` | `5` | `3` |
| Never lowers the rank | `kthLargest([5,1,9,3], 3)` | `3` | `1` |
| Puts equal values in the part above | `kthLargest([5,1,9,3], 2)` | `5` | runs until stopped |

Three of these can pass a first try with a small, tidy list. Test with repeated values and with k at both ends.

### What it costs

With a pivot that splits reasonably, each pass works on a fraction of the last one, and the total is a few passes over the list. A bad pivot every time removes one value per pass, and the work grows with the square of the length.

The counts ask for the median of random whole numbers. Each number is how many values a filter or a scan for the largest read. The first version also searches for each value and removes it, which is not counted. Against one full sort the gain is much smaller than this, because sorting is only a logarithm worse.

| Values | Quickselect | Take the largest k times |
|---|---|---|
| 1,000 | 4,334 | 375,250 |
| 4,000 | 28,580 | 6,001,000 |
| 16,000 | 105,650 | 96,004,000 |

## Where it breaks in production

- **A chosen pivot can be attacked.** With the value in the middle position as pivot, some inputs make every pass remove almost nothing. If the input comes from outside, pick the pivot at random.
- **Percentiles do not average.** The 99th percentile of each server does not give the 99th of the fleet. Keep histograms with the same bucket edges, add them up and read the percentile from the sum.
- **Memory.** This version makes new arrays on every pass. Splitting in place avoids that and reorders the input, which the caller may not expect.
- **Two meanings of percentile.** One picks a value that is in the data and one interpolates between two. PostgreSQL has a function for each. Say which you mean.

## Trade-offs

| Way | Work | Extra memory | Use when |
|---|---|---|---|
| Sort, then read | n log n | A copy of the list | Several ranks are needed |
| Quickselect | Grows with n on average, with its square at worst | Parts of the list, on each pass | One rank from data in memory |
| Heap of k | n log k | k values | A stream, and k is small |
| Histogram | Grows with n | Fixed | An estimate is enough |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The k-th smallest | Swap the two filters | `kthLargest([5,1,9,3], 2)` | `3` |
| The k largest, not only the k-th | Collect everything at least as large as the answer, sort it and keep the first k | `kthLargest([5,1,9,3,7], 3)` | `[9,7,5]` |
| The value just past the top k percent | Turn a percent below 100 into a rank | `kthLargest([5,1,9,3,7], 20)` | `7` |

### When to use something else

- You need many ranks from the same data: sort once.
- Values arrive as a stream and you want the top few: keep a heap.
- The data does not fit in memory and an estimate will do: a histogram or a sketch.
- The data is in a database: ask it, with an ordered set function.

## Interview questions

### Find the k-th largest value in an unsorted list. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I split around a pivot into above, equal and below, and keep the part that holds rank k, lowering the rank when I drop the part above. On average the parts shrink fast enough that the total grows with the length. The worst case grows with its square, so I pick the pivot at random. If the list is small or I need several ranks, sorting is simpler and I would say so.

**Follow-ups**

- What if k is larger than the length?
- Do it without changing the caller's list.

**Red flags**

- Sorts and stops there without saying what it costs.
- Splits into two parts and loops on equal values.

</details>

### Return the ten slowest requests from a stream of millions. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep a heap of ten with the smallest on top. A new request replaces the top only if it is slower. Memory stays at ten entries and each arrival costs a few steps. Quickselect is wrong here because it needs all the values at once.

**Follow-ups**

- Now ten for each endpoint.
- The stream is split across many servers.

**Red flags**

- Stores every request and sorts at the end.
- Keeps a heap with the largest on top and cannot say what to remove.

</details>

### Quickselect has a bad worst case. Can selection be made linear for every input? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Yes. Median of medians picks the pivot by sorting groups of five and taking the median of their medians, which is guaranteed to remove a fixed share each time. It does more work on ordinary input, so a practical choice is a random pivot, or starting with a cheap pivot and switching to the guaranteed one after several poor splits.

**Follow-ups**

- Why groups of five?
- When would you insist on the guarantee?

**Red flags**

- Says a random pivot removes the worst case.
- Cannot say what input causes it.

</details>

### Report latency percentiles by endpoint for a service with hundreds of instances. Design it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each instance counts requests into a histogram for each endpoint and sends the counts regularly. The store adds counts across instances and reads percentiles from the sum, so no percentile is ever averaged. I choose bucket edges closely around the targets we care about, because the error is bounded by the bucket width. Endpoints are route templates, not raw addresses, or the number of series explodes. A missing instance is shown as missing, and a few slow traces are kept to explain the numbers.

**Follow-ups**

- The target moves from 300 ms to 50 ms. What breaks?
- How do you pick examples to keep?

**Red flags**

- Computes a percentile on each instance and averages them.
- Stores every request time forever.

</details>

## Practise

**Exercise.** Write `kthLargest(values, k)`. Two of the tests use 200,000 values, one of them with every value equal.

Then write `closest(points, k)`: the k points nearest to 0,0. Sorting passes; try it with quickselect too.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same split gives a median, a percentile, the nearest few of anything and the cut-off for a top list.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Split into three piles (junior)

Given a list of numbers and a pivot, return three lists: the values below the pivot, the values equal to it and the values above it, each in the order they arrived.

<details>
<summary>One solution</summary>

```js
function threeWay(values, pivot) {
  const piles = [[], [], []];
  for (const value of values) piles[value < pivot ? 0 : value === pivot ? 1 : 2].push(value);
  return piles;
}
```

</details>

#### The middle value (mid)

Given a list of numbers in any order, return the median: the middle value once sorted, or the average of the two middle values when the count is even. Return null for an empty list, and leave the list as it was.

<details>
<summary>One solution</summary>

```js
function median(values) {
  if (!values.length) return null;
  // Places the value that belongs at index k there, by splitting only the side that holds it.
  const select = (list, k) => {
    const pivot = list[Math.floor(Math.random() * list.length)];
    const below = list.filter((v) => v < pivot);
    if (k < below.length) return select(below, k);
    const above = list.filter((v) => v > pivot);
    const upTo = list.length - above.length;
    return k < upTo ? pivot : select(above, k - upTo);
  };
  const half = values.length >> 1;
  return values.length % 2 ? select(values, half) : (select(values, half - 1) + select(values, half)) / 2;
}
```

</details>

#### The k most frequent (mid)

Given a list of strings and a number k, return the k strings that appear most often, most frequent first. Strings with the same count go in alphabetical order. Return them all when there are fewer than k different ones.

<details>
<summary>One solution</summary>

```js
function mostFrequent(words, k) {
  const counts = new Map();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  // There are far fewer different words than words, so sorting those is enough.
  return [...counts.keys()]
    .sort((a, b) => counts.get(b) - counts.get(a) || (a < b ? -1 : 1))
    .slice(0, k);
}
```

</details>

#### The slowest one in a hundred (senior)

times is a list of request durations and percent is a whole number from 1 to 100. Return the value at that percentile by the nearest rank rule: of the values in ascending order, the one in position percent times count divided by 100, rounded up, counting from 1. The list can hold 200,000 values.

<details>
<summary>One solution</summary>

```js
function percentile(times, percent) {
  // Multiply before dividing: 7 / 100 * 100 is not exactly 7.
  let k = Math.ceil((percent * times.length) / 100) - 1;
  let pool = times;
  for (;;) {
    const pivot = pool[Math.floor(Math.random() * pool.length)];
    const below = [];
    const above = [];
    for (const value of pool) {
      if (value < pivot) below.push(value);
      else if (value > pivot) above.push(value);
    }
    const upTo = pool.length - above.length;
    if (k < below.length) pool = below;
    else if (k < upTo) return pivot;
    else {
      k -= upTo;
      pool = above;
    }
  }
}
```

</details>

#### The k-th smallest across many servers (staff)

shards is a list of lists of whole numbers from 0 to 1,000,000,000, each already sorted, one per server. Return the k-th smallest of all the values together, counting from 1. Imagine that moving the values is too costly: try to ask each shard only how many of its values are at most x.

<details>
<summary>One solution</summary>

```js
function kthAcross(shards, k) {
  // What one server answers: how many of its values are at most x.
  const atMost = (list, x) => {
    let low = 0;
    let high = list.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (list[mid] <= x) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  // The answer is the smallest x with at least k values at or below it.
  let low = 0;
  let high = 1_000_000_000;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const count = shards.reduce((sum, list) => sum + atMost(list, mid), 0);
    if (count >= k) high = mid;
    else low = mid + 1;
  }
  return low;
}
```

</details>

</div>
