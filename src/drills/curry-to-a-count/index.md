---
title: "Curry until there are enough arguments"
description: "Collect arguments across calls until a count is reached, then call the function."
level: mid
topic: functions
minutes: 15
order: 6
---

## The task

Write `curry(fn, count)`. The result can be called with any number of arguments at a time. When at least `count` have been given, call `fn` with all of them. `count` defaults to `fn.length`. A partly filled function must be reusable.

{% practice 'drills/curry-to-a-count/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Return a function that either calls `fn` or returns another function holding more arguments.

</details>

<details>
<summary>Hint 2</summary>

Never push into a shared array. Make a new one on each call, or reuse breaks.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`fn.length` counts parameters only up to the first default or rest parameter, so pass the count for those. The reuse check is the one that separates answers: collecting into one array works the first time and fails the second.

</details>
