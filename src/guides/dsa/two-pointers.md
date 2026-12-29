---
title: "Two pointers: find the pair without trying every pair"
description: "Use a sorted list to rule out many pairs at once. Predict, trace, order the lines, then write it and run the tests in your browser."
order: 2
checked: 2026-12-29
lesson: two-pointers
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "PostgreSQL: planner and optimizer, join strategies"
    url: https://www.postgresql.org/docs/current/planner-optimizer.html
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - dsa/sliding-window
  - coding/two-pointers
  - backend/indexes-and-query-plans
---

## In brief

A reconciliation screen has a button: find the two payments that add up to this bank line. It was quick in review with 40 payments. At month end it got 200,000, and the tab froze.

```js
function pair(amounts, target) {
  for (let i = 0; i < amounts.length; i += 1) {
    for (let j = i + 1; j < amounts.length; j += 1) {
      if (amounts[i] + amounts[j] === target) return [i, j];
    }
  }
  return null;
}
```

Every payment is tried against every later one, so twice the payments is four times the pairs, on the main thread, where anything over 50 ms is a long task.

If the amounts are sorted, one comparison rules out a whole row of pairs. Start with the smallest and the largest. If they add to too little, the smallest cannot pair with anything, because even the largest was not enough. Move past it.

## How it works

### Predict

This version starts one index at each end. The amounts are 100, 250, 400 and 900 and the target is 800. What does `pair(amounts, 800)` return: `null`, `[2,2]` or `[1,3]`?

```js
function pair(amounts, target) {
  let low = 0;
  let high = amounts.length - 1;
  while (low <= high) {
    const sum = amounts[low] + amounts[high];
    if (sum === target) return [low, high];
    if (sum < target) low += 1;
    else high -= 1;
  }
  return null;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[2,2]`. With `<=` the two indexes may point at the same payment, so 400 is counted twice. No two different payments add to 800. The test must be `<`.

</details>

### Trace it

Now with `<`. The amounts are 20, 30, 45, 60, 70 and 90 and the target is 105. For each comparison, say which two indexes are compared.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Comparison | Low index | High index | Sum | Then |
|---|---|---|---|---|
| 1 | 0 | 5 | 110 | Too much, lower high |
| 2 | 0 | 4 | 90 | Too little, raise low |
| 3 | 1 | 4 | 100 | Too little, raise low |
| 4 | 2 | 4 | 115 | Too much, lower high |
| 5 | 2 | 3 | 105 | Found |

</details>

### Read a solution

```js
function pair(amounts, target) {
  // Start with the smallest and the largest.
  let low = 0;
  let high = amounts.length - 1;
  // Keep going while they are two different payments.
  while (low < high) {
    // Compare their sum with the target.
    const sum = amounts[low] + amounts[high];
    if (sum === target) return [low, high];
    // Move the one index that can improve the sum.
    if (sum < target) low += 1;
    else high -= 1;
  }
  // No pair exists.
  return null;
}
```

Each comparison moves one index and they never move back, so there is at most one comparison for each payment.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
else high -= 1;
return null;
while (low <= high) {
function pair(amounts, target) {
let high = amounts.length - 1;
const sum = amounts[low] + amounts[high];
if (sum < target) low += 1;
}
}
if (sum < target) high -= 1;
let low = 0;
while (low < high) {
if (sum === target) return [low, high];
```

</div>

## Where it breaks in production

- **The list is not sorted.** The method is wrong, silently. Sorting costs more than the search itself, and `sort` without a comparator orders numbers as text.
- **You need the original rows.** After sorting, an index points into the sorted copy. Sort pairs of amount and id, and return ids.
- **Money as decimals.** 0.1 + 0.2 is not equal to 0.3 in JavaScript. Keep amounts in the smallest unit as whole numbers.
- **More than one pair.** The first pair found may not be the right one. A real reconciliation needs dates and references, and a person to confirm.
- **The data is in a database.** Do the matching there. PostgreSQL's merge join walks two sorted inputs together, as `matched` below does.

## Trade-offs

| Way | Cost in time | Memory | Use when |
|---|---|---|---|
| Try every pair | Grows with the square | None extra | A handful of items |
| Two pointers on sorted data | One pass | Two numbers | It is already sorted, or comes sorted from an index |
| Sort, then two pointers | The sort dominates | A sorted copy, or none in place | The data will be searched again |
| A map of values seen | One pass | One entry per item | Unsorted data and memory to spare |

## Interview questions

### Why is it safe to move only one index? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the sum is too small, the low value is too small even with the largest value left, so no pair containing it can work and I can discard it. When the sum is too large, the same holds for the high value. So each step removes one value and never removes an answer.

**Follow-ups**

- What breaks if the list is not sorted?
- How would you find all pairs without repeating one?

**Red flags**

- Describes the movement without saying why nothing is lost.

</details>

### The list arrives unsorted. Would you still sort it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For one search, a map of values already seen is one pass and keeps the original positions, at the cost of memory for every item. I would sort if I could do it in place and did not need the original positions, if the data were searched many times or if I needed pairs near the target and not only exact ones.

**Follow-ups**

- How does the map version avoid using one item twice?
- What if the list does not fit in memory?

**Red flags**

- Sorts and then returns positions in the sorted copy as if they were the original ones.

</details>

### Two files of a million ids each, sorted. Which were added and which removed? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One index in each file. Equal ids advance both. If the old one is smaller it was removed, if the new one is smaller it was added, and whatever is left in either file at the end belongs to that side. One pass, and it can stream both files.

**Follow-ups**

- How do you check the assumption that both are sorted by the same rule?
- What if an id can appear twice?

**Red flags**

- Loads both into sets without asking about size.
- Forgets what remains after one file ends.

</details>

## Practise

**Exercise.** Write `pair`, which returns two indexes, lower first, or `null`, and run the tests. The last one has 200,000 payments, so the version that tries every pair runs out of time.

Then write `matched(invoices, payments)`. Both lists are sorted. It returns, in order, each invoiced amount that has a payment of its own: two invoices of 10 and one payment of 10 give one match.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`batches(sizes, limit)`. sizes are the sizes of files, in rising order. A batch carries one or two files and at most limit bytes. Return the fewest batches that carry them all. No file is larger than limit. There can be 200,000 files.

</div>

The same two indexes merge two sorted logs, compare two sorted lists of ids and remove duplicates in place.
