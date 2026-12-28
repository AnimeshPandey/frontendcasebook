---
title: "The best run in a list of changes"
description: "Find the contiguous stretch with the largest sum, including when every number is negative."
level: mid
topic: dynamic programming
minutes: 15
order: 15
---

## The task

Given daily changes, write `bestRun(changes)` returning `{ sum, from, to }` for the non empty contiguous stretch with the largest sum (`to` is included). For an empty list return `null`. Prefer the earliest best stretch.

{% practice 'drills/best-run-of-changes/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

At each day, either extend the current run or start again here.

</details>

<details>
<summary>Hint 2</summary>

Start again only when the run so far is below zero.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is Kadane's idea: a negative total can only hurt what follows, so drop it. Starting `best` at 0 is the classic bug, which fails when every value is negative. Returning the bounds is a small change that shows you understand the loop and have not memorised it.

</details>
