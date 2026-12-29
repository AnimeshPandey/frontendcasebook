---
title: "Binary search: find the place without looking everywhere"
description: "Halve a sorted range until one place is left, and get the edges right. Predict, trace, order the lines, then write it in your browser."
order: 5
checked: 2026-12-29
lesson: binary-search
sources:
  - name: "git: git bisect"
    url: https://git-scm.com/docs/git-bisect
  - name: "Google Research: nearly all binary searches and mergesorts are broken"
    url: https://research.google/blog/extra-extra-read-all-about-it-nearly-all-binary-searches-and-mergesorts-are-broken/
  - name: "MDN: long task"
    url: https://developer.mozilla.org/en-US/docs/Glossary/Long_task
related:
  - coding/binary-search-on-the-answer
  - dsa/two-pointers
  - dsa/which-pattern
---

## In brief

A long table draws only the rows on screen. To find the first one, each scroll position was checked against every row. It was smooth with 500 rows and stuttered with 100,000.

```js
function rowsAt(tops, positions) {
  return positions.map((position) => tops.filter((top) => top <= position).length - 1);
}
```

Each position reads every row, although the rows are in order and most of them cannot be the answer. On the main thread, anything over 50 ms is a long task the reader can feel.

Look at the middle row. If it starts at or above the position, everything before it is ruled out. If it starts below, everything after it is. Each look halves what is left, so 100,000 rows take at most 17.

## How it works

Think of `low` and `high` as places where the answer can end, not as rows. The search is for the first row that starts below the position. That place can be anywhere from 0 to the number of rows, and the last of those is past the end of the list.

### Predict

This version searches by halving. The row tops are 0, 40, 100 and 150, and the scroll position is 200. What does `rowsAt(tops, [200])` return: `[2]`, `[3]` or `[4]`?

```js
function rowsAt(tops, positions) {
  return positions.map((position) => {
    let low = 0;
    let high = tops.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (tops[middle] <= position) low = middle + 1;
      else high = middle;
    }
    return low - 1;
  });
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[2]`. The end after the last row is a place the answer can be, and starting `high` at the last index leaves it out. So the last row is never found. `high` must start at `tops.length`.

</details>

### Trace it

The row tops are 0, 40, 100, 150, 230, 300, 360, 420, 500, 560, 600, 700, 760, 820 and 900. The position is 610. `low` starts at 0 and `high` at 15. After each step, what are they?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Middle row | Its top | Low after | High after |
|---|---|---|---|---|
| 1 | 7 | 420 | 8 | 15 |
| 2 | 11 | 700 | 8 | 11 |
| 3 | 9 | 560 | 10 | 11 |
| 4 | 10 | 600 | 11 | 11 |

The two met at 11, so the row on screen is 10.

</details>

### Read a solution

```js
function rowsAt(tops, positions) {
  // Answer each position on its own.
  return positions.map((position) => {
    // The first row below the position is somewhere from 0 to the length.
    let low = 0;
    let high = tops.length;
    // Halve until one place is left.
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      // Keep the half that can still hold the answer.
      if (tops[middle] <= position) low = middle + 1;
      else high = middle;
    }
    // The row on screen is the one before that place.
    return low - 1;
  });
}
```

Three choices go together: `high` starts past the end, the loop runs while `low < high`, and `high = middle` keeps `middle` as a possible answer. Change one without the others and you get an endless loop or a missed row.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
function rowsAt(tops, positions) {
let low = 0;
while (low < high) {
if (tops[middle] <= position) low = middle + 1;
}
});
let high = tops.length - 1;
return positions.map((position) => {
let high = tops.length;
const middle = Math.floor((low + high) / 2);
else high = middle;
return low - 1;
}
if (tops[middle] < position) low = middle + 1;
```

</div>

## Where it breaks in production

- **The list is not in order.** The search returns a place, confidently, and it is wrong.
- **Rows that change height.** The tops must be updated when a row grows, and every top after it moves. Many changes call for a tree of sums instead.
- **A test that is not all yes then all no.** Halving works only if the answers change once. A flaky build breaks `git bisect` for the same reason.
- **The middle in other languages.** `(low + high) / 2` can overflow a 32 bit integer. It did in Java's own binary search. Use `low + (high - low) / 2` there.
- **A position before the first row.** The result is -1. Decide what that means where you call it.

## Trade-offs

| Way | Cost of one search | Cost of keeping it | Use when |
|---|---|---|---|
| Read every item | Grows with the list | None | A short list, or one search |
| Binary search | Grows with the logarithm | The list must stay sorted | Many searches, few changes |
| A map by key | About the same at any size | One entry per item | Exact matches only |
| A balanced tree or database index | Grows with the logarithm | Kept sorted on every write | Many searches and many changes |

A map is faster for an exact value, but it cannot answer "the last one before this". That question needs order.

## Interview questions

### Find the first index where a condition becomes true. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I search the places 0 to n, where n means never. While low is below high I test the middle. If it is true, high becomes middle, otherwise low becomes middle plus one. When they meet, that is the first true place, and each step shrinks the range.

**Follow-ups**

- How do you find the last index where it is false?
- Why can this loop not run for ever?

**Red flags**

- Cannot say what low and high mean while the loop runs.
- Fixes off by one errors by trial and error.

</details>

### A release broke something among 1,000 commits. How do you find it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `git bisect` with a script that exits 0 for good and 1 for bad. It halves the range each time, so about ten builds. First I make sure the check is reliable and that the fault appears once and stays.

**Follow-ups**

- Some commits do not build. What then?
- The check fails one time in five. What changes?

**Red flags**

- Reads the diffs in order.
- Trusts a bisect over a flaky test.

</details>

### When would you not use binary search on sorted data? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the list is tiny and a plain loop is clearer. When I only need exact matches and can keep a map. When the data changes constantly, so that keeping it sorted costs more than searching saves. And when it lives in a database, where an index does this already.

**Follow-ups**

- What is the cost of inserting into a sorted array?
- How does a database index use the same idea?

**Red flags**

- Sorts before every search.

</details>

## Practise

**Exercise.** Write `rowsAt` and run the tests. The last one has 200,000 positions in 200,000 rows, in no order, so reading every row each time runs out of time.

Then write `firstFailing(count, passes)`. Versions are numbered from 0. `passes(i)` is true until the first broken one and false from then on. Return its number, or `count` if all pass, in as few calls as you can.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`smallestLimit(files, hours)`. A worker handles files in the order given, one run each hour. A run takes files one after another while their total size stays at most the limit, and a file is never split. Return the smallest limit that finishes everything within hours runs. File sizes are whole numbers. There is at least one file and there can be 100,000. hours is at least 1.

</div>

The same search finds the row under the scroll position, the commit that broke a build and the smallest server that can carry a load.
