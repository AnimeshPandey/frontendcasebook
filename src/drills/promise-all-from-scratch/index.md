---
title: "Write Promise.all"
description: "Collect results in input order, fail on the first rejection and handle plain values and empty input."
level: mid
topic: async
minutes: 20
order: 4
---

## The task

Write `all(items)` that behaves like `Promise.all` for an iterable of promises or plain values: resolve with results in input order, reject with the first rejection, and resolve with `[]` for no items. Do not use `Promise.all` or `Promise.allSettled`.

{% practice 'drills/promise-all-from-scratch/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Order comes from the index, not from who finishes first.

</details>

<details>
<summary>Hint 2</summary>

Count how many are left. `Promise.resolve` turns a plain value into a promise.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Three traps: pushing results in completion order, forgetting the empty case, and counting with `results.length`, which jumps when a later index is set first. Rejecting early does not cancel the other work, and it is worth saying so. A follow up asks for a limit on how many run at once.

</details>
