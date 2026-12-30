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

A reconciliation screen has a button: find the two payments that add up to this bank line. It was quick in review with 40 payments. At month end it got 200,000, and the tab froze. The story is made up.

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

### Why it works

The amounts are sorted, one index starts at each end, and every pair not yet ruled out lies between them.

If the sum is too small, the amount at `low` can be dropped. The amount at `high` is the largest still in play, so nothing else will lift it to the target. If the sum is too large, the same argument drops the amount at `high`. Each step removes only amounts that cannot be part of an answer, so an answer is never stepped over.

On a list that is not sorted the argument fails, and the method with it.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| `<=` in place of `<` in the loop | `pair([5], 10)` | `null` | `[0,0]` |
| Both branches move `low` | `pair([20,30,45,60,70,90], 75)` | `[1,2]` | `null` |
| The comparison with the target is reversed | `pair([20,30,45,60,70,90], 105)` | `[2,3]` | `null` |
| Returns the amounts, not their positions | `pair([20,30,45,60,70,90], 105)` | `[2,3]` | `[45,60]` |

The first pairs a payment with itself.

### What it costs

Each step moves one index inward, so there are fewer than n steps and no extra memory.

The counts come from amounts where no pair exists, so both versions look everywhere. Each number is how many times an amount was read.

| Payments | Two indexes | Every pair |
|---|---|---|
| 1,000 | 1,998 | 999,000 |
| 2,000 | 3,998 | 3,998,000 |
| 4,000 | 7,998 | 15,996,000 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Every pair, with all amounts different | Record the pair and move both indexes | `pair([1,4,6,9], 10)` | `[[0,3],[1,2]]` |
| The closest pair that does not go over | Remember the best sum at or under the target | `pair([20,30,45,60,70,90], 103)` | `[1,4]` |

For three amounts that add to a target, fix one in an outer loop and run this on the rest. That is n squared, in place of n cubed.

### When to use something else

- The list is unsorted and you need the original positions: one pass with a map from amount to position, without sorting.
- You will ask about many targets on the same list: sort once and keep it sorted.
- The amounts are money held as decimals: compare in whole cents, or sums that should be equal may not compare equal.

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

### Now find three payments that add up to the target, and report each set once. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Sort, then for each first payment run the two index search over the ones after it for the remainder. To report each set of amounts once, skip a first payment equal to the one before it, and after a match move both indexes past any repeats. It is n squared for the search, which covers the cost of sorting.

**Follow-ups**

- What changes if the three must be payments and not amounts, so repeats count?
- Can you stop the outer loop early?

**Red flags**

- Three nested loops with no mention of their cost.
- Removes duplicates afterwards by turning each result into text.

</details>

### Two services each send a stream of ids in order, and you must report ids that appear in only one of them. The streams never end. Design it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In a finished pair of sorted lists I would walk both with one index each and report whichever side is behind. A live stream adds the question of when an id is truly missing: the other side may only be slow, and after a retry an older id may still turn up. So each stream needs a watermark, a promise that nothing older will arrive, and an id is reported once both watermarks have passed it. I would ask how late an event may be, bound the memory by that, and count what arrives after it. I would also say what happens when one side stops: nothing newer gets reported and the ids from the other side pile up, so that needs a limit and its own alert.

**Follow-ups**

- The ids are not in order after all. What do you keep?
- How do you avoid reporting the same id twice after a restart?

**Red flags**

- Waits for the streams to finish.
- Reports an id missing the moment the other side shows a larger one, without asking about order.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Merge two logs by time (junior)

Two servers each wrote a log in rising order of time. A line is [time, text]. Return one log in rising order. Where two lines have the same time, the line from the first log goes first.

<details>
<summary>One solution</summary>

```js
function mergeLogs(first, second) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < first.length && j < second.length) {
    out.push(second[j][0] < first[i][0] ? second[j++] : first[i++]);
  }
  return out.concat(first.slice(i), second.slice(j));
}
```

</details>

#### Pairs that fit the budget (mid)

prices is sorted from low to high. Return how many pairs of two different items cost no more than budget together.

<details>
<summary>One solution</summary>

```js
function pairsWithin(prices, budget) {
  let low = 0;
  let high = prices.length - 1;
  let pairs = 0;
  while (low < high) {
    if (prices[low] + prices[high] <= budget) {
      pairs += high - low;
      low += 1;
    } else {
      high -= 1;
    }
  }
  return pairs;
}
```

</details>

#### Time both people are busy (mid)

Each calendar is a list of [start, end] meetings, sorted, with no two meetings in the same calendar overlapping or touching. Return the stretches when both people are in a meeting, in order. A meeting that ends when another starts shares no time with it.

<details>
<summary>One solution</summary>

```js
function bothBusy(mine, yours) {
  const out = [];
  let i = 0;
  let j = 0;
  while (i < mine.length && j < yours.length) {
    const start = Math.max(mine[i][0], yours[j][0]);
    const end = Math.min(mine[i][1], yours[j][1]);
    if (start < end) out.push([start, end]);
    if (mine[i][1] < yours[j][1]) i += 1;
    else j += 1;
  }
  return out;
}
```

</details>

#### The largest banner between two posts (senior)

posts lists the height of each post in a row, one metre apart. A banner hung between two posts is as wide as the distance between them and as tall as the shorter one. Return the largest area any pair allows, or 0 with fewer than two posts.

<details>
<summary>One solution</summary>

```js
function largestBanner(posts) {
  let left = 0;
  let right = posts.length - 1;
  let best = 0;
  while (left < right) {
    best = Math.max(best, (right - left) * Math.min(posts[left], posts[right]));
    // Only moving the shorter post can give anything larger.
    if (posts[left] < posts[right]) left += 1;
    else right -= 1;
  }
  return best;
}
```

</details>

#### The water a wall of blocks can hold (staff)

heights lists a row of stacks of blocks, each one block wide. Rain fills every dip that has something at least as tall on both sides, and runs off the ends. Return how many block-sized units of water stay. Use a fixed amount of memory beside the input.

<details>
<summary>One solution</summary>

```js
function held(heights) {
  let left = 0;
  let right = heights.length - 1;
  let leftWall = 0;
  let rightWall = 0;
  let water = 0;
  while (left <= right) {
    // The lower side is settled: something at least as tall stands on the other.
    if (leftWall <= rightWall) {
      leftWall = Math.max(leftWall, heights[left]);
      water += leftWall - heights[left];
      left += 1;
    } else {
      rightWall = Math.max(rightWall, heights[right]);
      water += rightWall - heights[right];
      right -= 1;
    }
  }
  return water;
}
```

</details>

</div>
