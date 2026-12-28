---
title: "Run async jobs one after another"
description: "Start each job only when the one before it has finished, and stop at the first failure."
level: mid
topic: async
minutes: 10
order: 43
---

## The task

`jobs` is a list of functions that return a promise or a value. Write `series(jobs)` resolving to their results in order. Do not start a job until the one before has finished. Reject on the first failure and start nothing more.

{% practice 'drills/one-after-another/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

`await` inside a `for` loop is exactly right here.

</details>

<details>
<summary>Hint 2</summary>

Do not call the jobs with `map`, which starts them all at once.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The rule of thumb that `await` in a loop is a mistake does not apply when order matters. The `reduce` version builds a promise chain and is harder to read. Ask whether the caller needs the results that succeeded before the failure.

</details>
