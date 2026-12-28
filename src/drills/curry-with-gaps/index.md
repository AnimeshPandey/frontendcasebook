---
title: "Curry with placeholders"
description: "Let a caller leave a gap and fill it later, without sharing state between calls."
level: staff
topic: functions
minutes: 25
order: 79
---

## The task

Write `curry(fn, count = fn.length)` as before, and export `_`, a placeholder. An `_` in a call leaves that position open. Later arguments fill the open positions from left to right, then add to the end. Call `fn` once the first `count` positions are all filled, passing any extra arguments too. A partly filled function must stay reusable.

{% practice 'drills/curry-with-gaps/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Merge the held arguments with the new ones into a new array on every call.

</details>

<details>
<summary>Hint 2</summary>

Walk the held array: where there is a gap, take the next new argument. Then append the rest.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The two decisions are what counts as ready and what happens to extra arguments, so state both first. A symbol is a safe placeholder because no real argument can equal it. Say what a gap costs: readers must count positions, and an object argument is often clearer.

</details>
