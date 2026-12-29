---
title: "Merging ranges: sort first, then walk once"
description: "Turn overlapping times into busy blocks and count how many happen at once. Predict, trace, order the lines, then write it in your browser."
order: 8
checked: 2026-12-29
lesson: merge-intervals
sources:
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
  - name: "Google Calendar API: free and busy query"
    url: https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query
related:
  - coding/intervals
  - system-design/ticket-booking
  - backend/time-zones
---

## In brief

A team calendar shades the hours when somebody is busy. It compared each meeting with every other and joined those that overlapped. For one team it was instant. For the whole company the page stopped responding.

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
