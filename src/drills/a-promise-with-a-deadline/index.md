---
title: "Give a task a deadline"
description: "Reject a slow task after a deadline, tell it to stop, and leave no timer behind."
level: mid
topic: async
minutes: 15
order: 102
---

## The task

A search gives up after a few seconds by racing the request against a timer. The request keeps running, and the timer is still pending after a fast answer. Fix <code>withDeadline(task, ms)</code>. It calls <code>task(signal)</code> and resolves with its result. After <code>ms</code> milliseconds it rejects with an error named <code>TimeoutError</code> and aborts the signal. When the task settles first, the timer must be cleared. It always returns a promise. Build it with <code>setTimeout</code>: the checks move that clock, and no other.

{% practice 'drills/a-promise-with-a-deadline/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>Promise.race</code> picks a winner and does nothing to the loser.

</details>

<details>
<summary>Hint 2</summary>

Keep the timer id, clear it in <code>finally</code>, and call <code>controller.abort()</code> when the time is up.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

A signal is a request to stop: <code>fetch</code> honours it, and your own code has to check it. Browsers also have <code>AbortSignal.timeout(ms)</code> and <code>AbortSignal.any()</code>, which do most of this; say which browsers you support before relying on them. Writing by hand what the platform has is a fair interview question and a poor habit.

</details>

Related: [fetch + AbortController: Cancel Ghost Requests](/fetch-race-abort/).
