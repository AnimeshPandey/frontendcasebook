---
title: "Write Array reduce"
description: "Build reduce yourself, including the two cases for the starting value and the empty array error."
level: mid
topic: arrays
minutes: 15
order: 16
---

## The task

Write `reduce(array, step, ...initial)` like the built in: `step(total, value, index, array)`. With no initial value, start from the first existing item. With nothing to start from, throw a `TypeError`. Skip holes, and do not visit items the callback adds.

{% practice 'drills/array-reduce-from-scratch/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Use a rest parameter so that you can tell a missing value from `undefined`.

</details>

<details>
<summary>Hint 2</summary>

Find the first index that exists when there is no initial value.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`initial === undefined` is the common mistake, since the caller may pass `undefined` on purpose. Say what each argument of the callback is, and which index the first call gets in each case.

</details>
