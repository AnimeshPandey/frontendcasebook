---
title: "Two numbers that reach a target"
description: "Return the positions of a pair with the target sum in one pass, without using one item twice."
level: junior
topic: hashing
minutes: 12
order: 13
---

## The task

Write `pair(numbers, target)` that returns the two indexes `[i, j]`, `i < j`, of numbers adding to `target`, or `null`. One item cannot be used twice. If several pairs exist, return the one whose second index comes first.

{% practice 'drills/two-numbers-to-a-target/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

For each number, ask whether the other half has been seen.

</details>

<details>
<summary>Hint 2</summary>

Look up before you store, so a number cannot match itself.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

State the quadratic answer in a sentence and move to the map. The order of looking up and storing is the whole trick. Follow ups: a sorted input allows two pointers and no extra memory; asking for values changes what you store; three numbers is the next step.

</details>
