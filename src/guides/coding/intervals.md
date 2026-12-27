---
title: "Coding round: bookings and overlaps"
description: "Merge busy time and count rooms with half open intervals, then handle time zones and two people booking at once."
order: 7
checked: 2026-12-27
sources:
  - name: "PostgreSQL: Range types, bounds and exclusion constraints"
    url: https://www.postgresql.org/docs/current/rangetypes.html
  - name: "PostgreSQL: Transaction isolation"
    url: https://www.postgresql.org/docs/current/transaction-iso.html
  - name: "MDN: Array.prototype.sort"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort
related:
  - coding/sql-round
  - backend/idempotency-keys
---

## In brief

Meetings, shifts, maintenance windows and billing periods are all intervals. The prompts are: merge the busy time, find the free time, count the rooms. Most bugs are at the edges, so decide what they mean first.

## How it works

Use **half open** intervals: the start is included and the end is not. A meeting until 10 and one from 10 do not clash. PostgreSQL's built in date and integer ranges use the same form.

Sort by start, then walk once. Save this as `intervals.mjs`:

```js
const check = ([start, end]) => {
  if (!(end > start)) throw new RangeError(`empty or backwards: ${start} to ${end}`);
};

// Joins intervals that overlap or touch into stretches of busy time.
export function merge(intervals) {
  intervals.forEach(check);
  const out = [];
  for (const [start, end] of intervals.toSorted((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else out.push([start, end]);
  }
  return out;
}

export function roomsNeeded(intervals) {
  intervals.forEach(check);
  const events = intervals.flatMap(([start, end]) => [[start, 1], [end, -1]]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]); // an end before a start at the same time
  let now = 0;
  let most = 0;
  for (const [, change] of events) most = Math.max(most, (now += change));
  return most;
}
```

Save this as `intervals-check.mjs`:

```js
import { merge, roomsNeeded } from './intervals.mjs';

const day = [[14, 15], [9, 10], [9.5, 11], [11, 12]];
console.log(JSON.stringify(merge(day)));
console.log('rooms', roomsNeeded(day), 'back to back', roomsNeeded([[9, 10], [10, 11]]));
try {
  merge([[23, 1]]);
} catch (error) {
  console.log(error.message);
}
```

It prints:

```text
[[9,12],[14,15]]
rooms 2 back to back 1
empty or backwards: 23 to 1
```

`toSorted` leaves the caller's list alone, and the comparison function matters: without one, numbers are sorted as text.

## Where it breaks in production

### Two people book the same slot

Both requests check, both find it free and both insert. Put the rule in the database. PostgreSQL can refuse overlapping ranges with an exclusion constraint. To combine it with a room id, add the `btree_gist` extension.

### Time zones and clock changes

When clocks change, some local times happen twice and some are skipped. Store instants for what happened. For future events, keep the local time and the zone name.

### Across midnight

A shift from 23 to 1 looks backwards as hours of a day. Use full dates and times.

### Inclusive ends from another system

One side means up to and including the 31st. Convert at the boundary to the first moment that is not included.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Half open | Neighbours join cleanly | People say end dates inclusively |
| Sort then walk | Simple and fast | The whole list at once |
| Interval tree or index | Fast lookups on data that changes often | More machinery |
| Database constraint | No races | Errors to catch and explain |

## Interview questions

### Do 9 to 10 and 10 to 11 overlap? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Not with half open intervals, which is what I would choose for bookings. I would say so and confirm it, because the answer changes one comparison.

**Follow-ups**

- When would you want them merged anyway?

**Red flags**

- Writing code without deciding.

</details>

### Find the first free half hour for five people. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Put all their busy intervals together, merge, then walk the gaps inside working hours and take the first that is long enough. Ask whose working hours and which time zones.

**Follow-ups**

- How does it change with a thousand people?

**Red flags**

- Testing every minute of the month.

</details>

### Stop double booking across many servers. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A check in application code races. Let one authority decide: an exclusion constraint, or a transaction that locks the room's row and then checks. Every writer must do the same, and in PostgreSQL at Read Committed, so that the check sees what was committed while it waited. Return a clear conflict and offer other times.

**Follow-ups**

- What changes with several databases?

**Red flags**

- A lock in one server's memory.

</details>

## Practise

**Exercise.** Write `free(busy, from, to, minutes)` that returns the gaps of at least that length, with times given in minutes.

**Expected result.** With busy time from 540 to 600 and 630 to 720, a window from 540 to 780 and 30 minutes, it returns 600 to 630 and 720 to 780.
