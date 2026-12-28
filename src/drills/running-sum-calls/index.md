---
title: "A sum that keeps taking calls"
description: "Build sum(1)(2)(3)() and explain why each step must be a new function."
level: mid
topic: functions
minutes: 10
order: 7
---

## The task

Write `sum` so that `sum(1)(2)(3)()` is 6. Each call with a number returns a new function. A call with nothing returns the total. An earlier step must stay usable.

{% practice 'drills/running-sum-calls/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

The total so far can live in a closure.

</details>

<details>
<summary>Hint 2</summary>

Check the number of arguments, not whether the value is truthy, or 0 will end the chain.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`if (next)` is the usual bug, since 0 is falsy. Keeping the total in one variable outside is the other. Some interviewers ask for a version without the final empty call, using `valueOf` or `toString`: say it works only where the value is converted, so it is a trick and not a design.

</details>
