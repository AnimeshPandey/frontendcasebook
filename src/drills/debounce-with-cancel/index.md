---
title: "Debounce, with cancel and flush"
description: "Delay a call until things go quiet, keep the latest arguments and allow control."
level: mid
topic: components
minutes: 20
order: 77
---

## The task

Write `debounce(fn, ms)`. The returned function runs `fn` once, `ms` after the last call, with that call's arguments and `this`. It has `cancel()`, which drops the waiting call, and `flush()`, which runs it now. Both do nothing if nothing waits.

{% practice 'drills/debounce-with-cancel/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Each call clears the timer and starts a new one.

</details>

<details>
<summary>Hint 2</summary>

Keep the pending call as a function that can be run or thrown away.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

In a component the debounced function must survive renders, or each render makes a new timer, so every call is still delayed and none are merged. Flush before the page is hidden if the call saves work. A throttle is the other tool, for when you want regular calls during the activity.

</details>
