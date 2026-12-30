---
title: "Merge sort: count what is out of order"
description: "Sort each half, merge, and count swapped pairs on the way. Predict, trace, put the lines in order, then write it in your browser."
order: 22
checked: 2026-12-30
lesson: merge-sort
sources:
  - name: "NIST Dictionary of Algorithms: merge sort"
    url: https://xlinux.nist.gov/dads/HTML/mergesort.html
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "MDN: Array.prototype.slice"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice
  - name: "SciPy: Kendall tau"
    url: https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.kendalltau.html
  - name: "PostgreSQL: indexes and ORDER BY"
    url: https://www.postgresql.org/docs/current/indexes-ordering.html
  - name: "PostgreSQL: work_mem"
    url: https://www.postgresql.org/docs/current/runtime-config-resource.html
  - name: "PostgreSQL: multicolumn indexes"
    url: https://www.postgresql.org/docs/current/indexes-multicolumn.html
  - name: "PostgreSQL: LIMIT and ordering"
    url: https://www.postgresql.org/docs/current/queries-limit.html
related:
  - coding/complexity-analysis
  - dsa/binary-search
  - dsa/heaps
---

## In brief

A team compared a new search ranking with the old one by counting the pairs of results that had changed order. It checked every pair. On one page of results it was instant. Over the whole catalogue the nightly job was still running in the morning. The story is made up.

```js
function outOfOrder(ranks) {
  let pairs = 0;
  for (let i = 0; i < ranks.length; i += 1) {
    for (let j = i + 1; j < ranks.length; j += 1) {
      if (ranks[i] > ranks[j]) pairs += 1;
    }
  }
  return pairs;
}
```

Sorting already compares the items. A merge sort can count the pairs while it sorts, a whole block at a time.

## How it works

Split the list in half and sort each half. Then merge them by taking the smaller front item again and again. When the right half gives the next item, it was behind every item still waiting on the left, so add that number to the count.

### Predict

This version checks each item against the one before it. The old ranks, in the new order, are 4, 1, 2 and 3. Does it count `1`, `3` or `4`?

```js
function outOfOrder(ranks) {
  let pairs = 0;
  for (let i = 1; i < ranks.length; i += 1) {
    if (ranks[i - 1] > ranks[i]) pairs += 1;
  }
  return pairs;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It counts 1. Only neighbours are compared. The 4 moved ahead of three items, so three pairs changed order.

</details>

### Trace it

Merge the sorted halves 2, 5, 8 and 1, 6, 7. After each value is taken, how many left values still wait and how many pairs are counted?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Value taken | Left values waiting | Pairs counted |
|---|---|---|
| 1 from the right | 3 | 3 |
| 2 from the left | 2 | 3 |
| 5 from the left | 1 | 3 |
| 6 from the right | 1 | 4 |
| 7 from the right | 1 | 5 |
| 8 from the left | 0 | 5 |

</details>

### Read a solution

```js
function outOfOrder(ranks) {
  let pairs = 0;
  const sort = (list) => {
    if (list.length < 2) return list;
    // Halve until a single item is left, which is already sorted.
    const middle = list.length >> 1;
    const left = sort(list.slice(0, middle));
    const right = sort(list.slice(middle));
    const merged = [];
    let i = 0;
    let j = 0;
    while (i < left.length && j < right.length) {
      // On a tie the left item goes first.
      if (left[i] <= right[j]) {
        merged.push(left[i]);
        i += 1;
      } else {
        merged.push(right[j]);
        j += 1;
        // It was behind every item still waiting on the left.
        pairs += left.length - i;
      }
    }
    return merged.concat(left.slice(i), right.slice(j));
  };
  sort(ranks);
  return pairs;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
merged.push(right[j]);
}
return pairs;
function outOfOrder(ranks) {
const middle = list.length >> 1;
let i = 0;
merged.push(left[i]);
j += 1;
return merged.concat(left.slice(i), right.slice(j));
}
let pairs = 0;
const left = sort(list.slice(0, middle));
let j = 0;
i += 1;
pairs += left.length - i;
};
if (left[i] < right[j]) {
const sort = (list) => {
const right = sort(list.slice(middle));
while (i < left.length && j < right.length) {
} else {
}
sort(ranks);
pairs += 1;
if (list.length < 2) return list;
const merged = [];
if (left[i] <= right[j]) {
```

</div>

### Why it works

Each half counts its own pairs, which leaves only pairs with one item in each half. Both halves come back sorted.

So when the next right item is smaller than the next left one, it is smaller than everything still waiting on the left, and they are all counted at once. Equal values are taken from the left, so they are not counted.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Takes equal values from the right | `outOfOrder([2,2])` | `0` | `1` |
| Counts one pair, not all that are waiting | `outOfOrder([3,4,1,2])` | `4` | `2` |
| Drops what is left of the right half | `outOfOrder([5,4,4])` | `2` | `1` |
| Does not sort the left half | `outOfOrder([4,3,5,5])` | `1` | `0` |

### What it costs

The list is halved until single items remain, and every level of merging handles each item once. That is about n log n time and n extra memory.

The counts use values in a random order. Each number is how many times a value was read to compare it.

| Values | While merge sorting | Compare every pair |
|---|---|---|
| 1,000 | 17,420 | 999,000 |
| 2,000 | 38,870 | 3,998,000 |
| 4,000 | 85,790 | 15,996,000 |

## Where it breaks in production

- **The default sort.** `[10, 9, 1].sort()` compares them as text and gives `[1, 10, 9]`. Pass `(a, b) => a - b`.
- **Equal values.** Take from the left on a tie. It keeps the sort stable and does not count a tie as a swap.
- **Memory.** The merge needs room for a second copy. Data larger than memory is sorted in pieces and merged from disk.
- **Large counts.** The number of pairs grows with the square of the list. Past `Number.MAX_SAFE_INTEGER`, use a `BigInt`.

## Trade-offs

| Way | Work | Note |
|---|---|---|
| `Array.prototype.sort` | The engine chooses | Stable since ECMAScript 2019, and it cannot count for you |
| Merge sort | Size times its logarithm | Needs a second copy |
| Check every pair | Size squared | Fine for a page of results |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The sorted list, not the count | Return what the sort returns | `outOfOrder([4,1,3,2])` | `[1,2,3,4]` |
| Pairs where the earlier one is smaller | Merge from largest to smallest, taking the left when equal | `outOfOrder([1,3,2])` | `2` |

### When to use something else

- You only want the list sorted: the built in `sort`, which the standard requires to be stable.
- The data is larger than memory: sort pieces that fit, write them out, and merge the files.
- Values keep arriving and the count must stay current: a Fenwick tree if the range of values is known, or a balanced tree that keeps the size of each branch if it is not.

## Interview questions

### Count the pairs that are out of order. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Merge sort, counting during the merge. When an item from the right half is taken, add the number of items left in the left half, because it was behind all of them. Ties go to the left.

**Follow-ups**

- What do equal values count as?
- The list is too big for memory.

**Red flags**

- Writes two loops and stops.
- Sorts first and then tries to count.

</details>

### Merge many sorted files into one. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the front line of each file in a heap. Write the smallest, then read the next line from the file it came from. Memory is one line per file, plus buffers.

**Follow-ups**

- Two files only.
- Thousands of files.

**Red flags**

- Loads everything and sorts it again.

</details>

### What does a stable sort promise, and when do you rely on it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Items that compare as equal keep the order they had. I rely on it to sort by one key and then by another, or so that rows do not jump about when a table is sorted again.

**Follow-ups**

- Is the built-in sort stable?
- Sort by two keys in one pass.

**Red flags**

- Says every sort is stable.

</details>

### Two search rankings list the same results in a different order. How would you put a number on how different they are? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I take each item of the second list, look up its position in the first, and count the pairs out of order in that list of positions, in n log n time. Dividing by the number of pairs gives 0 for the same order and 1 for the reverse. This is the normalised Kendall tau distance, and Kendall's tau is 1 minus twice it. Real rankings need two more decisions: what to do with items in only one list, and whether a swap at the top should weigh more than one far down. I would settle both before comparing anything.

**Follow-ups**

- The lists share only half their items. What now?
- Why might a user care more about the first three places?

**Red flags**

- Counts only the positions that differ.
- Compares every pair of a very long list without saying what it costs.

</details>

### An endpoint sorts millions of rows and has become slow. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I look at the plan first. If the database sorts to return one page, an index with the columns filtered by equality first, then the sort columns, lets it read rows already sorted and stop at the limit. The order needs a unique last column, or rows with equal values can repeat or go missing between pages. If it must sort, I check whether the sort spills to disk and give that query more memory, not the whole server, since every sort in every session can use that much. Sorting in the service would only move the work.

**Follow-ups**

- Users can sort by any of twelve columns. Which do you index?
- What does a new index cost on writes?

**Red flags**

- Fetches every row and sorts in the service.
- Raises the memory limit for all sessions without looking at how many sort at once.

</details>

## Practise

**Exercise.** Write `outOfOrder(ranks)`. The last test reverses 300,000 items, so checking every pair runs out of time.

Then write `swappedPairs(before, after)`: how many pairs of result ids are in the opposite order in the new ranking.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

Merging sorted runs also sorts files too big for memory and joins two ordered feeds.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Cut a list into runs already in order (junior)

A run is a stretch of neighbouring values that never goes down. Cut values into as few runs as possible and return them in their order. A merge sort that starts from runs like these has less left to do.

<details>
<summary>One solution</summary>

```js
function sortedRuns(values) {
  const runs = [];
  for (let i = 0; i < values.length; i += 1) {
    // A value lower than the one before it starts a new run.
    if (i === 0 || values[i] < values[i - 1]) runs.push([]);
    runs[runs.length - 1].push(values[i]);
  }
  return runs;
}
```

</details>

#### What changed between two lists (mid)

before and after are lists of whole numbers in rising order with no repeats. Return {added, removed}: the numbers only in after and only in before, each in rising order. Each list may hold 200,000 numbers, so walk the two together.

<details>
<summary>One solution</summary>

```js
function changes(before, after) {
  const added = [];
  const removed = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (j >= after.length || before[i] < after[j]) removed.push(before[i++]);
    else if (i >= before.length || after[j] < before[i]) added.push(after[j++]);
    else {
      i += 1;
      j += 1;
    }
  }
  return { added, removed };
}
```

</details>

#### How many later ones are smaller (senior)

For each number in values, return how many numbers after it in the list are smaller than it. There may be 100,000 values.

<details>
<summary>One solution</summary>

```js
function smallerAfter(values) {
  const count = new Array(values.length).fill(0);
  // Sort the positions by value. A left one gains every right one already taken ahead of it.
  const sort = (list) => {
    if (list.length < 2) return list;
    const mid = list.length >> 1;
    const left = sort(list.slice(0, mid));
    const right = sort(list.slice(mid));
    const out = [];
    let i = 0;
    let j = 0;
    while (i < left.length || j < right.length) {
      if (j >= right.length || (i < left.length && values[left[i]] <= values[right[j]])) {
        count[left[i]] += j;
        out.push(left[i++]);
      } else out.push(right[j++]);
    }
    return out;
  };
  sort([...values.keys()]);
  return count;
}
```

</details>

#### Pairs where one is over twice a later one (senior)

Count the pairs of positions i before j where values[i] is more than twice values[j]. The values are whole numbers and may be below zero. There may be 100,000 of them.

<details>
<summary>One solution</summary>

```js
function doubledPairs(values) {
  let pairs = 0;
  const sort = (list) => {
    if (list.length < 2) return list;
    const mid = list.length >> 1;
    const left = sort(list.slice(0, mid));
    const right = sort(list.slice(mid));
    // Count before merging: the test is not the order being sorted into.
    let j = 0;
    for (const x of left) {
      while (j < right.length && x > 2 * right[j]) j += 1;
      pairs += j;
    }
    const out = [];
    let i = 0;
    let k = 0;
    while (i < left.length && k < right.length) out.push(left[i] <= right[k] ? left[i++] : right[k++]);
    return out.concat(left.slice(i), right.slice(k));
  };
  sort(values);
  return pairs;
}
```

</details>

#### Runs with a total in range (staff)

values is a list of whole numbers, which may be below zero, and low is at most high. Count the runs of one or more neighbouring values whose total is at least low and at most high. There may be 100,000 values, and every total is a safe integer.

<details>
<summary>One solution</summary>

```js
function runsInRange(values, low, high) {
  // The total of a run is one running total minus an earlier one.
  const totals = [0];
  for (const value of values) totals.push(totals[totals.length - 1] + value);
  let count = 0;
  const sort = (list) => {
    if (list.length < 2) return list;
    const mid = list.length >> 1;
    const left = sort(list.slice(0, mid));
    const right = sort(list.slice(mid));
    // Both halves are sorted, so the two ends of the window only ever move forward.
    let from = 0;
    let to = 0;
    for (const x of left) {
      while (from < right.length && right[from] - x < low) from += 1;
      while (to < right.length && right[to] - x <= high) to += 1;
      count += to - from;
    }
    const out = [];
    let i = 0;
    let j = 0;
    while (i < left.length && j < right.length) out.push(left[i] <= right[j] ? left[i++] : right[j++]);
    return out.concat(left.slice(i), right.slice(j));
  };
  sort(totals);
  return count;
}
```

</details>

</div>
