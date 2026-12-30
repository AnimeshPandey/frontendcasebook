---
title: "Prefix sums: answer any range with one subtraction"
description: "Add a list up once, then get the total of any stretch from two numbers. Predict, trace, order the lines, then write it in your browser."
order: 3
checked: 2026-12-30
lesson: prefix-sums
sources:
  - name: "Prometheus: metric types, counters"
    url: https://prometheus.io/docs/concepts/metric_types/
  - name: "PostgreSQL: window functions"
    url: https://www.postgresql.org/docs/current/tutorial-window.html
  - name: "MDN: Number.MAX_SAFE_INTEGER"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/MAX_SAFE_INTEGER
related:
  - dsa/sliding-window
  - coding/sliding-window
  - system-design/metrics-monitoring
---

## In brief

A usage export lists the total for each date range a customer asked for. It was quick in review with a month of data. A customer with years of daily counts and 200,000 ranges waited so long that they gave up. The story is made up.

```js
function totals(counts, ranges) {
  return ranges.map(([from, to]) => counts.slice(from, to + 1).reduce((sum, count) => sum + count, 0));
}
```

Each range adds its days again. Twice the data and twice the ranges is four times the work.

Add the counts up once, keeping the total before each day. The total of any range is then the total after its last day less the total before its first. A meter in a house works this way, and so does a Prometheus counter, which only goes up until a restart sets it back to zero. Between two restarts, usage in a period is one reading less another.

## How it works

### Predict

This version adds up once and then subtracts. The counts are 4, 1, 3 and 2, and the range asks for positions 1 to 2. What does it return: `[3]`, `[4]` or `[8]`?

```js
function totals(counts, ranges) {
  const running = [];
  let sum = 0;
  for (const count of counts) {
    sum += count;
    running.push(sum);
  }
  return ranges.map(([from, to]) => running[to] - running[from]);
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[3]`. The running totals are 4, 5, 8 and 10, and 8 less 5 is 3. `running[from]` already includes the day at `from`, so taking it away loses that day. The answer should be 4.

</details>

### Trace it

Now keep the total before each day, starting with 0. The counts are 4, 1, 3, 2 and 5. Write the running totals down, then for each range say which two you subtract.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

The running totals are 0, 4, 5, 8, 10 and 15.

| Range | Total after it | Total before it | Sum of the range |
|---|---|---|---|
| 1 to 2 | 8 | 4 | 4 |
| 0 to 3 | 10 | 0 | 10 |
| 3 to 4 | 15 | 8 | 7 |
| 2 to 2 | 8 | 5 | 3 |

</details>

### Read a solution

```js
function totals(counts, ranges) {
  // Before any day, the total is zero.
  const before = [0];
  // Add each day to the total before it.
  for (const count of counts) {
    before.push(before[before.length - 1] + count);
  }
  // Total after the last day, less total before the first.
  return ranges.map(([from, to]) => before[to + 1] - before[from]);
}
```

`before` has one entry more than `counts`. That extra zero is what lets a range start at the first day without a special case.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
const before = [0];
return ranges.map(([from, to]) => before[to + 1] - before[from]);
function totals(counts, ranges) {
}
return ranges.map(([from, to]) => before[to] - before[from]);
before.push(before[before.length - 1] + count);
const before = [];
for (const count of counts) {
```

</div>

### Why it works

`before[i]` is the sum of the first i counts. The total from `from` to `to` is everything up to and including `to`, less everything before `from`.

The 0 at the front is the sum of no days. Because of it, a range that starts on the first day needs no special case.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Stops one short of `to` | `totals([4,1,3,2], [[1,2]])` | `[4]` | `[1]` |
| Takes away `before[from - 1]` | `totals([4,1,3,2], [[0,3]])` | `[10]` | `[NaN]` |
| Takes away one day too many | `totals([4,1,3,2], [[1,2]])` | `[4]` | `[3]` |
| Adds each count to the first total, not the last | `totals([4,1,3,2], [[1,2]])` | `[4]` | `[-1]` |

`NaN` is what subtracting a missing item gives.

### What it costs

Building the totals is one pass, and each question after that is one subtraction. The price is one more array as long as the data.

The counts use as many questions as days, each asking for the whole list. Each number is how many times a day's count was read.

| Days and questions | Running totals | Add each range again |
|---|---|---|
| 1,000 | 1,000 | 1,000,000 |
| 2,000 | 2,000 | 4,000,000 |
| 4,000 | 4,000 | 16,000,000 |

## Where it breaks in production

- **The ends of a range.** Say whether `to` is included and write it in the name or the type. Most off by one faults here are two people assuming differently.
- **The data changes.** A correction to an old day makes each later total wrong. Appending a new day is cheap, editing the past is not.
- **Positions are not dates.** A day with no rows leaves no entry, and position 30 is no longer the thirtieth day. Fill the gaps first, or search the dates for the position.
- **Large totals.** Above 9,007,199,254,740,991 a JavaScript number can no longer hold each whole number, and a running total gets there sooner than the values in it.
- **Decimals.** Subtracting two large totals of fractions can lose the small answer. Keep money in whole units.
- **In SQL.** A running total ordered by a column gives rows with the same value the same total. Order by something unique if each row needs its own.

## Trade-offs

| Way | Cost of one range | Cost of changing one value | Use when |
|---|---|---|---|
| Add the range each time | Grows with the range | None | Few ranges, or data that keeps changing |
| Running totals | One subtraction | Rebuild everything after it | The past is fixed |
| A Fenwick tree or segment tree | Grows with the logarithm | Grows with the logarithm | Ranges and edits are both frequent |
| Totals per day or hour in the database | One read per bucket | Update one bucket | The data is large and already there |

Subtraction only works for things that can be undone. A sum and a count can, so an average can too. A maximum cannot: if the first ten days and the first three have the same largest value, you cannot tell what days four to ten held.

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| The average per day | Divide by the number of days | `totals([4,1,3,2], [[1,2]])` | `[2]` |
| How many days had no errors | Add 1 for each zero, and 0 otherwise | `totals([4,0,0,2], [[0,3]])` | `[2]` |
| The exclusive or of the range | Use `^` both to build and to answer | `totals([4,1,3,2], [[1,2]])` | `[2]` |

The method works when the combining step is associative and can always be undone, as addition is by subtraction, and exclusive or on 32 bit whole numbers is by itself. The largest value in a range cannot be undone this way.

### When to use something else

- Values change between questions: a Fenwick tree updates and answers in log n.
- You want the largest or smallest in a range: a sparse table if nothing changes, a segment tree if it does.
- There is one question: add the range and stop.

## Interview questions

### Why does the list of running totals start with 0? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** So that entry i means the total of the first i items. A range from a to b, both included, is then entry b + 1 less entry a, and a range that starts at the beginning needs no special case.

**Follow-ups**

- What changes if `to` is not included?
- How would you do the same for a rectangle in a grid?

**Red flags**

- Adds an `if` for ranges that start at zero and cannot say why the zero removes it.

</details>

### Count the stretches that add to a target. Some values are negative. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A sliding window fails, because adding an item can lower the sum, so there is no direction to move. With running totals, a stretch adds to the target when the total now less an earlier total equals it. I walk once, keeping a map of how often each total has been seen, starting with zero seen once.

**Follow-ups**

- Why is the map read before the current total is added to it?
- How large can the answer get?

**Red flags**

- Uses a sliding window without asking about negative values.
- Stores only whether a total was seen, not how often.

</details>

### Values are now corrected all the time, and ranges are still asked. What do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** With plain running totals one correction rewrites everything after it. I would first ask how often each happens. If edits are rare, rebuild from the edited position. If both are frequent, a Fenwick tree makes each cost grow with the logarithm of the size. If the data lives in a database, keep one total per bucket and add the buckets in the range.

**Follow-ups**

- What if most corrections are to the last few days?
- How would readers see a consistent total during a rebuild?

**Red flags**

- Reaches for a tree without asking how often values change.

</details>

### Errors are counted by service and by hour. Answer the total for any block of services and hours. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I keep a table where each cell holds the total of everything above and to the left of it, with a row and a column of zeros at the edges. A block is then the big corner, less the strip above, less the strip to the left, plus the piece taken away twice. It takes one pass over the grid to build and four reads per question. The services must have a fixed order, and only a block of neighbours in that order takes four reads.

**Follow-ups**

- One cell is corrected. How much of the table changes?
- The user picks services that are not next to each other. What now?

**Red flags**

- Adds every cell of the block for each question.
- Forgets the piece that was subtracted twice.

</details>

### A dashboard shows totals over any date range for 10,000 customers, and events can arrive days late. What do you store? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I would store one count per customer per day and add the days at read time. A year is 365 rows for one customer, which is a small indexed read. Running totals make reads cheaper but every late event rewrites all the totals after it, so I would add them only if measurements showed the read was too slow. A cheaper step first is one total per month, adding the odd days at each end. I would fix whose midnight ends a day before writing any data, and show how complete recent days are.

**Follow-ups**

- A customer asks for days in their own time zone. What does that do to your rows?
- How do you apply the same late event only once?

**Red flags**

- Keeps running totals without saying what a late event costs.
- Never mentions time zones.

</details>

## Practise

**Exercise.** Write `totals` and run the tests. The last one has 200,000 ranges, so adding each range again runs out of time.

Then write `periods(changes, target)`. A balance changes each day, up or down. It returns how many stretches of days in a row add to exactly target.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`clicks(grid, areas)`. grid holds the number of clicks on each square of a page, as grid[row][column]. Each area is [top, left, bottom, right], counted from 0, with both ends included. Return the clicks inside each area. The grid can be 300 by 300, and there can be 100,000 areas.

</div>

The same running totals answer date range reports, sum any rectangle of a grid and count stretches that hit a target.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Where the two sides weigh the same (junior)

values holds whole numbers. Return the first position where the sum of everything before it equals the sum of everything after it, leaving out the value at that position. Return -1 when there is none. Do not add the sides up again for each position.

<details>
<summary>One solution</summary>

```js
function balancePoint(values) {
  const total = values.reduce((sum, value) => sum + value, 0);
  let before = 0;
  for (let i = 0; i < values.length; i += 1) {
    if (before === total - before - values[i]) return i;
    before += values[i];
  }
  return -1;
}
```

</details>

#### Add many bookings, then read every day (mid)

There are days numbered 0 to days - 1. Each booking is [first, last, seats] and takes that many seats on every day from first to last inclusive, all within range. Return the seats taken on each day. The work should grow with days plus bookings, not with their product.

<details>
<summary>One solution</summary>

```js
function taken(days, bookings) {
  // Note only where each booking starts and stops, then run one total along.
  const change = new Array(days + 1).fill(0);
  for (const [first, last, seats] of bookings) {
    change[first] += seats;
    change[last + 1] -= seats;
  }
  let now = 0;
  return change.slice(0, days).map((step) => (now += step));
}
```

</details>

#### The product of all the others (mid)

Return, for each position, the product of every value except the one there. Do not use division, and do not multiply the others out again for each position. With one value the answer is [1].

<details>
<summary>One solution</summary>

```js
function others(values) {
  const out = [];
  let before = 1;
  for (let i = 0; i < values.length; i += 1) {
    out[i] = before;
    before *= values[i];
  }
  let after = 1;
  for (let i = values.length - 1; i >= 0; i -= 1) {
    out[i] *= after;
    after *= values[i];
  }
  return out;
}
```

</details>

#### The longest stretch with as many passes as failures (senior)

runs lists test results in order, each true for a pass or false for a failure. Return the length of the longest stretch of neighbouring results with exactly as many passes as failures.

<details>
<summary>One solution</summary>

```js
function longestEven(runs) {
  // A pass is one step up and a failure one step down. Equal heights mean a balanced stretch between them.
  const firstAt = new Map([[0, 0]]);
  let height = 0;
  let longest = 0;
  runs.forEach((passed, i) => {
    height += passed ? 1 : -1;
    if (firstAt.has(height)) longest = Math.max(longest, i + 1 - firstAt.get(height));
    else firstAt.set(height, i + 1);
  });
  return longest;
}
```

</details>

#### The shortest stretch that gains enough (staff)

changes lists the daily change in a number, which may be negative. target is at least 1. Return the length of the shortest run of neighbouring days whose changes add to at least target, or -1. There may be 100,000 days.

<details>
<summary>One solution</summary>

```js
function shortest(changes, target) {
  const before = [0];
  for (const change of changes) before.push(before[before.length - 1] + change);
  // Possible starts, with their running totals rising from front to back.
  const starts = [];
  let front = 0;
  let best = Infinity;
  for (let end = 0; end < before.length; end += 1) {
    while (front < starts.length && before[end] - before[starts[front]] >= target) {
      best = Math.min(best, end - starts[front]);
      front += 1;
    }
    while (front < starts.length && before[starts[starts.length - 1]] >= before[end]) starts.pop();
    starts.push(end);
  }
  return best === Infinity ? -1 : best;
}
```

</details>

</div>
