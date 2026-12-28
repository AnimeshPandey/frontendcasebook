---
title: "Merge overlapping bookings"
description: "Join time ranges that overlap or touch, without changing the input."
level: mid
topic: intervals
minutes: 15
order: 17
---

## The task

A booking is `[start, end]` with `start < end`. Write `merge(bookings)` that returns the busy ranges, sorted by start, with overlapping or touching bookings joined. `[1, 3]` and `[3, 5]` touch, so they become `[1, 5]`. Do not change the input.

{% practice 'drills/merge-overlapping-bookings/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Sort a copy by start. After that, a booking can only join the last range.

</details>

<details>
<summary>Hint 2</summary>

The end of the joined range is the larger of the two ends.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Two traps: taking the later end without comparing, which shrinks a range that holds another, and copying only the outer array, which changes the caller's pairs. Say whether touching ranges should join, since calendars differ. Sorting dominates, so n log n.

</details>
