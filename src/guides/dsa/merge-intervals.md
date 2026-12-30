---
title: "Merging ranges: sort first, then walk once"
description: "Turn overlapping times into busy blocks and count how many happen at once. Predict, trace, order the lines, then write it in your browser."
order: 8
checked: 2026-12-30
lesson: merge-intervals
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "Google Calendar API: free and busy query"
    url: https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query
  - name: "PostgreSQL: constraints on ranges"
    url: https://www.postgresql.org/docs/current/rangetypes.html
  - name: "PostgreSQL: transaction isolation"
    url: https://www.postgresql.org/docs/current/transaction-iso.html
related:
  - coding/intervals
  - system-design/ticket-booking
  - backend/time-zones
---

## In brief

A team calendar shades the hours when somebody is busy. It compared each meeting with every other and joined those that overlapped. For one team it was instant. For the whole company the page stopped responding. The story is made up.

```js
function busy(meetings) {
  const blocks = meetings.map(([start, end]) => [start, end]);
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      if (blocks[j][0] <= blocks[i][1] && blocks[i][0] <= blocks[j][1]) {
        blocks[i] = [Math.min(blocks[i][0], blocks[j][0]), Math.max(blocks[i][1], blocks[j][1])];
        blocks.splice(j, 1);
        j = i;
      }
    }
  }
  return blocks.sort((a, b) => a[0] - b[0]);
}
```

When few meetings overlap, each is compared with nearly all the others, so twice the meetings is about four times the comparisons.

Sort by start time and a meeting can only overlap the block you are building. One walk is enough.

## How it works

Calendar services answer the same question: Google Calendar has a query that returns free and busy information for a set of calendars.

### Predict

This version sorts first and walks once. One meeting runs from 1 to 10 and another from 2 to 3. What does it return: `[[1,10]]`, `[[1,3]]` or `[[1,10],[2,3]]`?

```js
function busy(meetings) {
  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);
  const blocks = [];
  for (const [start, end] of sorted) {
    const last = blocks[blocks.length - 1];
    if (last && start <= last[1]) last[1] = end;
    else blocks.push([start, end]);
  }
  return blocks;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[[1,3]]`. The second meeting overwrites the end, so the block shrinks. The end of a block must be the larger of the two.

</details>

### Trace it

The meetings, already in order, are 1 to 3, 2 to 6, 8 to 10, 9 to 9 and 10 to 12. After each one, how many blocks are there and where does the last one end?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Next meeting | Blocks so far | End of the last block |
|---|---|---|
| 1 to 3 | 1 | 3 |
| 2 to 6 | 1 | 6 |
| 8 to 10 | 2 | 10 |
| 9 to 9 | 2 | 10 |
| 10 to 12 | 2 | 12 |

</details>

### Read a solution

```js
function busy(meetings) {
  // Put them in the order they start, without changing the list given.
  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);
  const blocks = [];
  for (const [start, end] of sorted) {
    const last = blocks[blocks.length - 1];
    // A meeting that starts inside the last block can only stretch it.
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    // Otherwise it starts a new block.
    else blocks.push([start, end]);
  }
  return blocks;
}
```

`<=` joins meetings that touch. Whether 1 to 2 and 2 to 3 are one block is a product choice, so say it and test it.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
for (const [start, end] of sorted) {
const sorted = [...meetings].sort();
if (last && start <= last[1]) last[1] = Math.max(last[1], end);
function busy(meetings) {
}
const blocks = [];
}
const last = blocks[blocks.length - 1];
if (last && start <= last[1]) last[1] = end;
else blocks.push([start, end]);
const sorted = [...meetings].sort((a, b) => a[0] - b[0]);
return blocks;
```

</div>

### Why it works

The meetings are taken in order of start. So the next meeting cannot start before the current block did, and the only question is whether it starts at or before the block's end.

If it does, the block grows to the later of the two ends. If it does not, neither can any meeting after it, so the block is finished and will never change again.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| `<` in place of `<=` | `busy([[1,2],[2,3]])` | `[[1,3]]` | `[[1,2],[2,3]]` |
| Takes the new end, not the later one | `busy([[1,10],[2,3]])` | `[[1,10]]` | `[[1,3]]` |
| Sorts by end | `busy([[5,6],[1,10]])` | `[[1,10]]` | `[[5,10]]` |
| Does not sort | `busy([[10,11],[2,3]])` | `[[2,3],[10,11]]` | `[[10,11]]` |

### What it costs

The sort is usually n log n and the walk after it is n. The output holds at most n blocks.

The counts come from meetings that never overlap, given in a shuffled order. Each number is how many times a start or an end was read.

| Meetings | Sort, then one walk | Compare every pair |
|---|---|---|
| 1,000 | 19,254 | 1,510,422 |
| 2,000 | 42,586 | 6,029,938 |
| 4,000 | 93,086 | 23,948,552 |

## Where it breaks in production

- **Sorting without a comparator.** JavaScript then compares each pair of values as text, so a start of 10 comes before 2.
- **Times as local text.** "09:00" in two time zones is two different moments. Compare instants and convert only to show them.
- **A clock that changes.** On the day clocks go back, a local hour happens twice. Stored instants do not have this problem.
- **Booking the same slot twice.** Merging shows what is busy. It does not stop two people booking a free slot at once, which the database has to do.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Compare every pair | Grows with the square | A handful of ranges |
| Sort and walk | The sort dominates | All the ranges are at hand |
| Keep a sorted set of blocks and add to it | One search and a shift per addition | Ranges arrive one at a time |
| A range type in the database | Left to the database | The ranges are stored and queried there |

Counting how many happen at once needs a different walk: sort the starts and the ends apart and move through both.

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Meetings that only touch to stay apart | `<` in place of `<=` | `busy([[1,2],[2,3]])` | `[[1,2],[2,3]]` |
| Total busy time | Add the lengths of the blocks | `busy([[1,3],[2,6],[8,9]])` | `6` |
| The free gaps between blocks | Pair each block's end with the next start | `busy([[1,3],[2,6],[8,9]])` | `[[6,8]]` |

The first row is also a mistake in the table above. Which answer is right depends on whether meetings that only touch count as one block, so ask. All three assume every meeting ends after it starts.

### When to use something else

- Meetings arrive one at a time and each must be checked: keep the blocks sorted and binary search.
- You need the most that overlap at once: sort the starts and ends separately and count.
- You ask which meetings cover a given moment, many times: an interval tree.

## Interview questions

### Merge overlapping ranges. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask whether touching ranges join. I sort by start, then walk once: if a range starts at or before the end of the last block I set that end to the larger of the two, otherwise I start a block. The sort dominates the cost.

**Follow-ups**

- The list is already sorted. What changes?
- A new range arrives after you have merged. How do you add it?

**Red flags**

- Sets the end to the new range's end.
- Sorts numbers without a comparator.

</details>

### How many rooms do these meetings need? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The number of rooms is the most meetings running at one moment. I sort the starts and the ends separately and walk the starts, freeing every meeting that ended at or before this one. The largest number running is the answer.

**Follow-ups**

- Which room does each meeting get?
- What if a room needs ten minutes between meetings?

**Red flags**

- Counts overlaps with the first meeting only.

</details>

### Find a time when 500 people are all free. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Gather everyone's busy blocks within the window, merge them all together and read the gaps that are long enough, inside working hours in each person's zone. With 500 people there may be none, so I rank slots by how few people are busy, which is a count over starts and ends, after merging each person's own blocks so that nobody counts twice.

**Follow-ups**

- Calendars change while you compute. What do you promise?
- How do you avoid revealing what people's meetings are?

**Red flags**

- Checks every minute of the week for every person without sizing it.

</details>

### Bookings arrive one at a time and a clash must be refused. How do you do it? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** In memory, I keep the bookings sorted by start and binary search for where the new one goes. If it clashes with anything, it clashes with the one before or the one after, so I check only those two. That check alone is not enough with two requests at once, because both can pass before either is stored. So the rule belongs where the data is: PostgreSQL can refuse overlapping ranges with an exclusion constraint, and otherwise, at Read Committed, I would lock the room's row, then check and insert in one transaction.

**Follow-ups**

- Why is checking only the neighbours enough?
- A booking is moved, not created. What changes?

**Red flags**

- Checks, then inserts, with nothing to stop a second request between.
- Scans every booking ever made.

</details>

### Find a weekly slot for 500 people in several time zones. What do you have to get right? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A weekly meeting is a rule in a local time, not a list of instants, so I keep the time, the zone and the repeat rule, and work out the instants for the weeks I am checking. Daylight saving then moves people's busy time correctly. For each week I put everyone's busy blocks on the meeting zone's weekday and time, merge all the weeks into one and read the gaps, so a slot is free in every week. With 500 people there may be none, so the product has to rank slots by who cannot make them. I would also read only free or busy from calendars, not what the meetings are about.

**Follow-ups**

- Two zones change their clocks on different dates. What happens to the slot?
- How do you keep this fast when the search covers three months?

**Red flags**

- Stores a repeating meeting as fixed UTC instants.
- Returns nothing when there is no perfect slot.

</details>

## Practise

**Exercise.** Write `busy` and run the tests. The last one has 100,000 meetings that never overlap, so comparing every pair runs out of time.

Then write `rooms(meetings)`: how many rooms are needed so that no two meetings share one at the same time. Each meeting ends after it starts, and its room is free at that moment.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all five in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`gaps(from, to, meetings)`. Each meeting is [start, end], with whole numbers up to a billion. Return the free stretches between from and to, as [start, end] pairs in rising order, leaving out any with no length. Every meeting ends after it starts. There can be 100,000 meetings, in any order.

</div>

The same walk shades busy hours, joins highlighted spans of text and finds the peak number of open connections.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Do any two bookings clash? (junior)

bookings is a list of [start, end] pairs for one room, in any order, with each end after its start. Return true when any two share some time. A booking may start at the moment another ends.

<details>
<summary>One solution</summary>

```js
function clashes(bookings) {
  const sorted = [...bookings].sort((a, b) => a[0] - b[0]);
  return sorted.some((booking, i) => i > 0 && booking[0] < sorted[i - 1][1]);
}
```

</details>

#### Add a busy block (mid)

blocks is a sorted list of [start, end] pairs that neither overlap nor touch. Add the block extra and return the list in the same form, joining everything it overlaps or touches. Do not sort again.

<details>
<summary>One solution</summary>

```js
function addBlock(blocks, extra) {
  const out = [];
  let [start, end] = extra;
  let placed = false;
  for (const block of blocks) {
    if (block[1] < start) out.push(block);
    else if (block[0] > end) {
      if (!placed) out.push([start, end]);
      placed = true;
      out.push(block);
    } else {
      start = Math.min(start, block[0]);
      end = Math.max(end, block[1]);
    }
  }
  if (!placed) out.push([start, end]);
  return out;
}
```

</details>

#### The fewest clips that cover a match (mid)

clips lists [start, end] parts of a match that different cameras caught, in seconds from 0, in any order. Return the fewest clips that together show every moment from 0 to length, or -1 when they cannot. One clip may start at the moment another ends.

<details>
<summary>One solution</summary>

```js
function fewestClips(clips, length) {
  const sorted = [...clips].sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let used = 0;
  let next = 0;
  while (covered < length) {
    let reach = covered;
    // Of all the clips that can take over here, keep the one that runs longest.
    for (; next < sorted.length && sorted[next][0] <= covered; next += 1) reach = Math.max(reach, sorted[next][1]);
    if (reach === covered) return -1;
    covered = reach;
    used += 1;
  }
  return used;
}
```

</details>

#### Opening hours, less the closures (senior)

open and closed are each a sorted list of [start, end] pairs with no overlaps within a list. Return the parts of open that no closure covers, in order, leaving out any with no length.

<details>
<summary>One solution</summary>

```js
function stillOpen(open, closed) {
  const out = [];
  let next = 0;
  for (const [start, end] of open) {
    let from = start;
    while (next < closed.length && closed[next][1] <= from) next += 1;
    for (let i = next; i < closed.length && closed[i][0] < end; i += 1) {
      if (closed[i][0] > from) out.push([from, closed[i][0]]);
      from = Math.max(from, closed[i][1]);
    }
    if (from < end) out.push([from, end]);
  }
  return out;
}
```

</details>

#### Who is on call (staff)

shifts is a list of { from, to, who } in the order they were entered, with each to after its from. Where shifts overlap, the one entered later wins. Return the rota as [from, to, who] rows in order of time, with no overlaps, gaps left out, and neighbouring rows for the same person joined.

<details>
<summary>One solution</summary>

```js
function rota(shifts) {
  const edges = [...new Set(shifts.flatMap(({ from, to }) => [from, to]))].sort((a, b) => a - b);
  const rows = [];
  for (let i = 0; i + 1 < edges.length; i += 1) {
    const [from, to] = [edges[i], edges[i + 1]];
    const winner = shifts.findLast((shift) => shift.from <= from && shift.to >= to);
    if (!winner) continue;
    const last = rows.at(-1);
    if (last && last[1] === from && last[2] === winner.who) last[1] = to;
    else rows.push([from, to, winner.who]);
  }
  return rows;
}
```

</details>

</div>
