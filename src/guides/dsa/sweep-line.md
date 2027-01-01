---
title: "Sweep line: walk the changes in order and keep a running total"
description: "Turn ranges into changes, sort, and add as you go. Predict, trace and write it, and get ties at the same instant right."
order: 35
checked: 2027-01-01
lesson: sweep-line
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "PostgreSQL: range types and their bounds"
    url: https://www.postgresql.org/docs/current/rangetypes.html
  - name: "MDN: Date"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date
related:
  - dsa/merge-intervals
  - dsa/prefix-sums
  - dsa/heaps
---

## In brief

To size a database pool, a script read a week of jobs. For each moment a job started, it read every job again and added up the connections of those running then. A quiet week took a second. A busy one did not finish overnight. The script and the week are made up.

```js
function peakLoad(jobs) {
  let peak = 0;
  for (const [time] of jobs) {
    let load = 0;
    for (const [start, end, size] of jobs) if (start <= time && time < end) load += size;
    peak = Math.max(peak, load);
  }
  return peak;
}
```

It gives the right peak. Each start reads every job again, so ten times the jobs is about a hundred times the work.

## How it works

The load only changes when a job starts or ends. So forget the jobs and keep the changes: up by the size at the start, down by it at the end. Sort the changes by time and walk them once, adding as you go. The highest total you see is the peak. This walk along a sorted line of events is called a sweep.

### Predict

This version sorts the changes by time only. One job runs from 5 to 9 and another from 1 to 5, listed in that order, each of size 1. A job has let go at its end time. What does it return? Does it return 0, 1 or 2?

```js
function peakLoad(jobs) {
  const changes = [];
  for (const [start, end, size] of jobs) changes.push([start, size], [end, -size]);
  changes.sort((a, b) => a[0] - b[0]);
  let load = 0;
  let peak = 0;
  for (const [, change] of changes) {
    load += change;
    peak = Math.max(peak, load);
  }
  return peak;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns 2. At time 5 the first job starts and the second ends. The sort keeps equal times in the order they were added, so the start is counted before the end and the two seem to overlap. List the jobs the other way round and the same code says 1. Ties need their own rule.

</details>

### Trace it

The jobs are 1 to 4 of size 2, 2 to 6 of size 3, and 4 to 7 of size 1. For each change in order, say the time it happens and what the load is after it.

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Step | Time | Load after |
|---|---|---|
| 1 | 1 | 2 |
| 2 | 2 | 5 |
| 3 | 4 | 3 |
| 4 | 4 | 4 |
| 5 | 6 | 1 |
| 6 | 7 | 0 |

</details>

### Read a solution

At the same time, the smaller change sorts first, so every job that ends lets go before a job that starts takes its share.

```js
function peakLoad(jobs) {
  const changes = [];
  for (const [start, end, size] of jobs) {
    changes.push([start, size], [end, -size]);
  }
  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let load = 0;
  let peak = 0;
  for (const [, change] of changes) {
    load += change;
    peak = Math.max(peak, load);
  }
  return peak;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
changes.sort((a, b) => a[0] - b[0]);
changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
changes.push([start, size], [end, size]);
changes.push([start, size], [end, -size]);
peak = Math.max(peak, load);
let load = 0;
let peak = 0;
const changes = [];
load += change;
return peak;
for (const [start, end, size] of jobs) {
function peakLoad(jobs) {
for (const [, change] of changes) {
}
}
}
```

</div>

### Why it works

Between two changes nobody starts or ends, so the load cannot move. Every different load there is therefore shows up right after some change. With ends applied first at each instant, the totals in the middle of an instant are never higher than a real load, so the highest total is the true peak.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Sorts by time only | `peakLoad([[5,9,1],[1,5,1]])` | `1` | `2` |
| `sort()` with no comparison | `peakLoad([[2,3,1],[9,10,1]])` | `1` | `0` |
| The end adds instead of taking away | `peakLoad([[1,5,2],[3,8,4]])` | `6` | `12` |
| Keeps the last load, not the highest | `peakLoad([[1,5,3]])` | `3` | `0` |
| Counts jobs, not their sizes | `peakLoad([[1,5,2],[3,8,4]])` | `6` | `2` |

### What it costs

The sort takes most of the time: in proportion to the number of jobs times its logarithm. The walk reads each change once.

The jobs here start one apart. The numbers count how many times a job was read from the list. The comparisons inside the sort are not counted.

| Jobs | Sort, then walk | Read every job for every start |
|---|---|---|
| 1,000 | 1,000 | 1,001,000 |
| 2,000 | 2,000 | 4,002,000 |
| 4,000 | 4,000 | 16,004,000 |

## Where it breaks in production

- **The rule at the edges.** PostgreSQL writes a range that includes its start and not its end as `[)`, and its built in integer and date ranges use that form. If your data means something else, the tie order must change with it.
- **`sort()` without a comparison sorts text.** Numbers and pairs are turned into strings first, so 10 comes before 2. Always pass the comparison.
- **Missing ends.** A job that crashed may have no end. Left out, the peak can be too low. Left open for ever, every load after it really stopped is too high. Decide which, and count how many there are.
- **Clock readings are not instants.** Where clocks go back for daylight saving, the same local time happens twice. Compare timestamps, such as the milliseconds a `Date` holds, and turn them into local time only to show them.
- **Machines disagree about the time.** One server's clock can run ahead, so its end is logged later than a start that in fact came after it. Treat a very short overlap with suspicion.
- **Fractions drift.** Adding and taking away sizes such as 0.1 can leave a tiny remainder instead of 0. Count in whole units.

## Trade-offs

| Way | Fits | Watch for |
|---|---|---|
| Sort the changes and walk | All the ranges at hand | Holding two entries for each range |
| A difference array | Times on a small fixed set of slots | Memory grows with the number of slots |
| An ordered structure that updates | Ranges come and go while you ask | More code |
| A window query in the database | The rows already live there | Indexes, and the same rule for ties |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| A job still holds its size at its end time | Take before letting go at the same instant | `peakLoad([[1,5,1],[5,9,1]])` | `2` |
| When the peak first happens | Remember the time when the highest load rises | `peakLoad([[1,4,2],[2,6,3],[4,7,1]])` | `[5,2]` |

### When to use something else

- You need the merged busy stretches, not the load: sort by start and merge ranges.
- You only need to know whether any two clash: sort by start and compare neighbours.
- The next thing to end matters, as when handing out rooms: a heap of end times.

## Interview questions

### How do you find the most things happening at once? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I turn each one into two changes, up at its start and down at its end, sort the changes by time, and walk them with a running total, keeping the highest. When the end is not included, an end sorts before a start at the same instant. It is one sort and one pass, where asking each start about every range is work that grows with the square.

**Follow-ups**

- What do you return when there are no ranges?
- What if each one has a size?

**Red flags**

- Steps through every second of the day.
- Compares every pair without saying what that costs.

</details>

### One booking ends at 10:00 and the next starts at 10:00. Do they overlap? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That is a rule to agree, not something the code can know. With half open ranges, which include the start and not the end, they do not, and the sort must apply the end before the start at the same instant. If the end counts, the start goes first. I write the rule down and test that exact case in both input orders.

**Follow-ups**

- Which does your database use?
- What does a sort by time only do here?

**Red flags**

- Leaves ties to whatever order the input had.
- Adds or subtracts one from times that have no fixed step, to force an answer.

</details>

### When would you not sort and walk the ranges yourself? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When questions arrive one at a time while ranges keep changing, sorting again for each is wasteful: an ordered structure that updates in logarithmic time fits better. When the data sits in a database, a window query may do the sweep where the rows are. When times fall on a small fixed set of slots, a difference array needs no sort at all.

**Follow-ups**

- Rows arrive as a stream, slightly out of order. What then?
- The load is per tenant. How do you change it?

**Red flags**

- Sweeps the whole history on every request.
- Loads millions of rows into the application to count them.

</details>

### Your capacity plan comes from this peak. What would you check first? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Where the ranges come from. A job with no end, a crash that never logged one, clocks that disagree between machines and times written as local clock readings all move the peak. I look at how many records are missing an end, plot load over time instead of one number, and ask whether the week was a normal one before sizing anything by it.

**Follow-ups**

- What do you do with a job that has no end?
- Is the peak or a high percentile the better target?

**Red flags**

- Reports one number with no idea how it was measured.
- Sizes for the average.

</details>

## Practise

**Exercise.** Write `peakLoad(jobs)`: each job is `[start, end, size]`, holding its size from start up to but not at end, with each size a whole number above 0. Return the highest total held at once. The last test has 100,000 jobs.

Then write `timeOver(jobs, limit)`: for how long in total is the load above `limit`? `limit` is 0 or more, and times and sizes are whole numbers.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same walk answers how many are online, when a team is double booked, what a pool or a quota must hold and where price rules overlap.

### Further problems

Five more on the same idea, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### How long was anything running (junior)

Each run is [start, end], with whole numbers and end after start. Return the total time during which at least one run was going.

<details>
<summary>One solution</summary>

```js
function timeRunning(runs) {
  const changes = [];
  for (const [start, end] of runs) changes.push([start, 1], [end, -1]);
  changes.sort((a, b) => a[0] - b[0]);
  let open = 0;
  let total = 0;
  let last = 0;
  for (const [time, change] of changes) {
    if (open > 0) total += time - last;
    open += change;
    last = time;
  }
  return total;
}
```

</details>

#### Does the van ever overflow (mid)

Each trip is [passengers, from, to]: they get in at stop from and out at stop to, which is further along. Return true when the van never holds more than capacity. People get out before others get in at the same stop.

<details>
<summary>One solution</summary>

```js
function fits(trips, capacity) {
  const changes = [];
  for (const [people, from, to] of trips) changes.push([from, people], [to, -people]);
  changes.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let aboard = 0;
  for (const [, change] of changes) {
    aboard += change;
    if (aboard > capacity) return false;
  }
  return true;
}
```

</details>

#### How many rules apply at each moment asked (mid)

rules holds [start, end] pairs, each applying from start up to but not at end. Return, for each time in asked and in the same order, how many rules apply then. There can be 100,000 of each.

<details>
<summary>One solution</summary>

```js
function applying(rules, asked) {
  const changes = [];
  for (const [start, end] of rules) changes.push([start, 1], [end, -1]);
  changes.sort((a, b) => a[0] - b[0]);
  const order = asked.map((time, i) => [time, i]).sort((a, b) => a[0] - b[0]);
  const out = Array(asked.length).fill(0);
  let open = 0;
  let next = 0;
  for (const [time, i] of order) {
    // Apply every change up to and including this moment.
    while (next < changes.length && changes[next][0] <= time) {
      open += changes[next][1];
      next += 1;
    }
    out[i] = open;
  }
  return out;
}
```

</details>

#### Draw the load over time (senior)

Each job is [start, end, size], holding its size from start up to but not at end. Return the stretches with a load above 0 as [from, to, load], in time order. Two stretches that touch and have the same load must be one.

<details>
<summary>One solution</summary>

```js
function timeline(jobs) {
  const at = new Map();
  for (const [start, end, size] of jobs) {
    at.set(start, (at.get(start) ?? 0) + size);
    at.set(end, (at.get(end) ?? 0) - size);
  }
  const out = [];
  let load = 0;
  let from = 0;
  for (const time of [...at.keys()].sort((a, b) => a - b)) {
    const next = load + at.get(time);
    // A time where the changes cancel does not end the stretch.
    if (next === load) continue;
    if (load > 0) out.push([from, time, load]);
    load = next;
    from = time;
  }
  return out;
}
```

</details>

#### Draw the skyline (staff)

Each building is [left, right, height], with right after left and height above 0. Return the outline as [x, height] points: each point where the visible height changes, from left to right, ending at height 0. There are at most 2,000 buildings.

<details>
<summary>One solution</summary>

```js
function skyline(buildings) {
  const at = new Map();
  const add = (x, entry) => (at.has(x) ? at.get(x).push(entry) : at.set(x, [entry]));
  for (const [left, right, height] of buildings) {
    add(left, [height, true]);
    add(right, [height, false]);
  }
  // Heights standing now, smallest first. A heap would be faster for very many buildings.
  const standing = [];
  const place = (height) => {
    let low = 0;
    let high = standing.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (standing[middle] < height) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  const out = [];
  let shown = 0;
  for (const x of [...at.keys()].sort((a, b) => a - b)) {
    // Every change at this x is applied before the height is read.
    for (const [height, starts] of at.get(x)) {
      if (starts) standing.splice(place(height), 0, height);
      else standing.splice(place(height), 1);
    }
    const top = standing.length > 0 ? standing[standing.length - 1] : 0;
    if (top !== shown) out.push([x, top]);
    shown = top;
  }
  return out;
}
```

</details>

</div>
