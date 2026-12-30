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

A long table draws only the rows on screen. To find the first one, each scroll position was checked against every row. It was smooth with 500 rows and stuttered with 100,000. The story is made up.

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

### Why it works

Two sentences stay true all the way through the loop. Every row before `low` starts at or above the position on screen. Every row from `high` onwards starts below it.

Both are true at the start, when there are no such rows. Each step looks at one row and moves one boundary without breaking them. When `low` meets `high` there is nothing left to decide, and the answer is the last row of the first group, `low - 1`.

It also has to end. `middle` is at least `low` and, being rounded down, less than `high`. So both `low = middle + 1` and `high = middle` shrink the range.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| `<=` written as `<` | `rowsAt([0,40,100,150], [100])` | `[2]` | `[1]` |
| `low = middle` | `rowsAt([0,40,100,150], [50])` | `[1]` | runs until stopped |
| `high` starts at `tops.length - 1` | `rowsAt([0,40,100,150], [200])` | `[3]` | `[2]` |
| Returns `low` | `rowsAt([0,40,100,150], [50])` | `[1]` | `[2]` |

The first only shows when the position falls exactly on the top of a row, which is why that case belongs in the tests.

### What it costs

Each step throws away half of what is left, so a search takes about log n steps. The counts below are for one search for the last row. Each number is how many times a row's top was read.

| Rows | Binary search | Check every row |
|---|---|---|
| 1,000 | 9 | 1,000 |
| 10,000 | 13 | 10,000 |
| 100,000 | 16 | 100,000 |

Ten times the rows adds three or four reads.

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Where to insert the position, after equal tops | Return `low` | `rowsAt([0,40,100,150], [50,100])` | `[2,3]` |
| Where to insert it, before equal tops | Compare with `<` and return `low` | `rowsAt([0,40,100,150], [50,100])` | `[2,2]` |
| The row that starts exactly there, or none | Check `tops[low - 1]` before returning | `rowsAt([0,40,100,150], [100,50])` | `[2,-1]` |

The same loop also searches over answers. If "can this be done with x servers?" goes from no to yes once and stays yes, search x for the first yes.

### When to use something else

- The list is not sorted and you search it once: read it. Sorting costs more than the search saves.
- You only look up exact keys: a map.
- Items are inserted and removed all the time: a balanced tree or a database index keeps the order without shifting an array.
- Positions arrive in order, as in smooth scrolling: start from the last answer and walk.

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

### Row heights are known only after a row is drawn. Can you still binary search for the first visible row? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Yes, if I keep the top of each row as a running total of the heights before it, using an estimate until a row is measured. The catch is that one new measurement moves every top after it, which is n updates. A Fenwick tree over the heights updates and searches in log n. I would also keep the first visible row still on screen when a row above it changes height, or the page jumps under the reader.

**Follow-ups**

- How good does the estimate need to be?
- What happens to the scrollbar as estimates are replaced?

**Red flags**

- Recomputes every top on each scroll event.
- Assumes every row has the same height without saying so.

</details>

### You are bisecting 1,000 commits and the test that shows the bug fails only sometimes. What do you do? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Bisecting assumes that every commit before the culprit passes and every commit from it fails. A test that fails only sometimes breaks that: one lucky pass sends the search into the wrong half, and nothing later corrects it. So I first measure how often it fails on a known bad commit, then run each probe enough times that a false pass is unlikely, or make the test fail reliably by fixing the seed, the clock or the load. At the end I check the named commit and the one before it again. Commits that do not build get skipped, not guessed.

**Follow-ups**

- If it fails one time in ten, how many runs make a pass believable?
- The culprit turns out to be a dependency update. What now?

**Red flags**

- Takes one pass as proof the commit is good.
- Reads 1,000 commits by hand before trying to make the test reliable.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### A square root without Math.sqrt (junior)

A grid of square tiles is built from n tiles. Return the side of the largest square you can fill: the largest whole number whose square is at most n. Do not use Math.sqrt or ** 0.5.

<details>
<summary>One solution</summary>

```js
function side(n) {
  let low = 0;
  let high = n;
  while (low < high) {
    // Rounding up, or low could stay where it is for ever.
    const middle = Math.ceil((low + high) / 2);
    if (middle * middle <= n) low = middle;
    else high = middle - 1;
  }
  return low;
}
```

</details>

#### The version that was live (mid)

releases is a list of { at, version } in rising order of at. Return the version that was live at time: the last one released at or before it. Two releases can share a time, and then the one later in the list wins. Return null before the first release.

<details>
<summary>One solution</summary>

```js
function liveAt(releases, time) {
  let low = 0;
  let high = releases.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (releases[middle].at <= time) low = middle + 1;
    else high = middle;
  }
  return low === 0 ? null : releases[low - 1].version;
}
```

</details>

#### How many events in a range (mid)

times is sorted and may hold equal values. Return how many are at least from and less than to.

<details>
<summary>One solution</summary>

```js
function countBetween(times, from, to) {
  const firstAtLeast = (wanted) => {
    let low = 0;
    let high = times.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (times[middle] < wanted) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return Math.max(0, firstAtLeast(to) - firstAtLeast(from));
}
```

</details>

#### Place the replicas far apart (senior)

racks lists the positions of the racks along one long hall, in metres, in rising order and all different. You must put k replicas on k different racks, with k at least 2 and at most the number of racks. Return the largest distance you can guarantee between every two replicas.

<details>
<summary>One solution</summary>

```js
function spread(racks, k) {
  const fits = (gap) => {
    let placed = 1;
    let last = racks[0];
    for (const rack of racks) {
      if (rack - last >= gap) {
        placed += 1;
        last = rack;
      }
    }
    return placed >= k;
  };
  let low = 1;
  let high = racks[racks.length - 1] - racks[0];
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (fits(middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}
```

</details>

#### Which servers hold a key, across zones (staff)

ring is a list of { at, server, zone } in rising order of at. A server appears many times and is always in the same zone. To place the n copies of a key with hash h, walk the ring from the first entry with at greater than or equal to h, going round past the end. First take each server whose zone has no copy yet. If that gives fewer than n, walk again from the same place and add the other servers in the order found. Return the names in the order taken, with no server twice.

<details>
<summary>One solution</summary>

```js
function holders(ring, hash, n) {
  let low = 0;
  let high = ring.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ring[middle].at < hash) low = middle + 1;
    else high = middle;
  }
  const taken = new Set();
  const zones = new Set();
  for (const spreadOut of [true, false]) {
    for (let step = 0; step < ring.length && taken.size < n; step += 1) {
      const { server, zone } = ring[(low + step) % ring.length];
      if (taken.has(server) || (spreadOut && zones.has(zone))) continue;
      taken.add(server);
      zones.add(zone);
    }
  }
  return [...taken];
}
```

</details>

</div>
