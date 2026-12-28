---
title: "Build setTimeout from setInterval"
description: "Schedule and cancel one run using only an interval, and explain what a real polyfill cannot do."
level: mid
topic: timers
minutes: 20
order: 10
---

## The task

Write `later(fn, ms, ...args)`, returning an id, and `cancel(id)`. Use only `setInterval`, `clearInterval` and `Date.now`. Run `fn` once, not before `ms` have passed. A cancelled or finished id does nothing.

{% practice 'drills/your-own-set-timeout/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

An interval that checks the clock, then clears itself.

</details>

<details>
<summary>Hint 2</summary>

Keep a `Map` from your id to the interval so that `cancel` can find it.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Polling is the weakness: it wakes up far more often than needed, and the delay is rounded up to the next tick. Real timers are provided by the host, so this is an exercise in bookkeeping. Explain why `Date.now` can jump if the system clock changes, and what would be better.

</details>
