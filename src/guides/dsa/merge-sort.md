---
title: "Merge sort: count what is out of order"
description: "Sort each half, merge, and count swapped pairs on the way. Predict, trace, put the lines in order, then write it in your browser."
order: 22
checked: 2026-12-29
lesson: merge-sort
sources:
  - name: "NIST Dictionary of Algorithms: merge sort"
    url: https://xlinux.nist.gov/dads/HTML/mergesort.html
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "MDN: Array.prototype.slice"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice
related:
  - coding/complexity-analysis
  - dsa/binary-search
  - dsa/heaps
---

## In brief

A team compared a new search ranking with the old one by counting the pairs of results that had changed order. It checked every pair. On one page of results it was instant. Over the whole catalogue the nightly job was still running in the morning.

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

## Practise

**Exercise.** Write `outOfOrder(ranks)`. The last test reverses 100,000 items, so checking every pair runs out of time.

Then write `swappedPairs(before, after)`: how many pairs of result ids are in the opposite order in the new ranking.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all six in the second.

Merging sorted runs also sorts files too big for memory and joins two ordered feeds.
