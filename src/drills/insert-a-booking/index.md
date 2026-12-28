---
title: "Add one booking to a sorted day"
description: "Insert a range into ranges that are already sorted and apart, in one pass."
level: mid
topic: intervals
minutes: 15
order: 18
---

## The task

`busy` is a list of `[start, end]` ranges, sorted and not touching. Write `insert(busy, added)` that returns the new list with `added` merged in, under the same rules. Touching ranges join. Aim for one pass with no sort, and do not change the input.

{% practice 'drills/insert-a-booking/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Three groups: ranges that end before the new one, ranges that meet it, and ranges that start after it.

</details>

<details>
<summary>Hint 2</summary>

While ranges meet, widen the new range.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Appending and calling a merge function works and costs a sort. The one pass version uses what you were told about the input. With many inserts, ask about binary search or an interval tree, and note that splicing an array is still linear.

</details>
