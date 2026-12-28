---
title: "Build setInterval from setTimeout"
description: "Repeat with chained timeouts, stop cleanly from inside the callback and know how it drifts."
level: mid
topic: timers
minutes: 15
order: 11
---

## The task

Write `every(fn, ms)` that runs `fn` every `ms` using only `setTimeout`, and returns `stop()`. Calling `stop` inside `fn` must work. If `fn` throws once, later runs still happen.

{% practice 'drills/your-own-set-interval/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Schedule the next run before calling `fn`, so a throw does not end the chain.

</details>

<details>
<summary>Hint 2</summary>

Keep the latest timeout id, so that `stop` clears the right one.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Scheduling before the call keeps the chain alive after a throw and keeps the period closer to `ms`. It is still not exact: each delay starts when the last run starts, so lateness adds up. Ask whether runs may overlap when `fn` is asynchronous, and offer to wait for it before scheduling.

</details>
