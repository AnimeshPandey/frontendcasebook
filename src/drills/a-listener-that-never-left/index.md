---
title: "Fix a listener that is never removed"
description: "Fix a stop function that leaves its listener behind on the window."
level: junior
topic: debugging
minutes: 10
order: 88
---

## The task

`watchWidth(onChange)` calls `onChange` with the window width on every resize and returns a function that stops it. Stopping does nothing: each visit to the screen adds one more listener. Fix it.

{% practice 'drills/a-listener-that-never-left/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Two arrow functions with the same body are two different functions.

</details>

<details>
<summary>Hint 2</summary>

Keep the function in a variable and pass that variable both times.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

`removeEventListener` removes the function you give it, matched by identity, and says nothing when there is no match. An `AbortSignal` passed to `addEventListener` is another way out: one `abort()` removes every listener that shares it.

</details>
