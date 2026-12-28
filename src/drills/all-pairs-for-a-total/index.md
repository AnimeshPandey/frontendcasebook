---
title: "Every pair of values that makes a total"
description: "List each distinct pair of values once, using an item only once within a pair."
level: mid
topic: hashing
minutes: 15
order: 45
---

## The task

Write `pairs(numbers, target)` returning every distinct pair of values `[a, b]` with `a <= b` and `a + b === target`, where `a` and `b` come from different positions. Sort the pairs by `a`. All inputs are safe whole numbers.

{% practice 'drills/all-pairs-for-a-total/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Count how often each value appears.

</details>

<details>
<summary>Hint 2</summary>

A value paired with itself needs a count of at least two.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Sorting first and walking two pointers inward also works and needs no map. Be precise about what distinct means, since the interviewer may want every pair of positions, which can be quadratic in size.

</details>
