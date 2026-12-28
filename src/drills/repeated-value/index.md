---
title: "Is any value repeated"
description: "Find a repeat in one pass and say what the sorting answer would cost instead."
level: junior
topic: hashing
minutes: 8
order: 12
---

## The task

Write `hasRepeat(values)` that is true if any value appears twice. Aim for linear time: the list can hold 200,000 items. `NaN` counts as equal to `NaN`. Do not change the input.

{% practice 'drills/repeated-value/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

A `Set` remembers what you have seen.

</details>

<details>
<summary>Hint 2</summary>

`Set` already treats `NaN` as equal to itself.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Give the choices: compare every pair, which is quadratic and uses no extra memory; sort a copy, which takes n log n; or a set, linear time and linear memory. Then ask which limit matters. Objects are compared by identity, so say what equal should mean before using this on records.

</details>
