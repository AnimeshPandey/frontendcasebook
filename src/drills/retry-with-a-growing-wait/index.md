---
title: "Retry with a growing wait"
description: "Try a failing task again, waiting twice as long each time, and give up with the last error."
level: mid
topic: async
minutes: 15
order: 101
---

## The task

The starting code looks like it retries, but a rejected promise passes straight through it. Fix <code>retry(task, { tries, wait })</code>. Call <code>task()</code> up to <code>tries</code> times. After the first failure wait <code>wait</code> milliseconds, then twice that, then four times. Resolve with the first success. After the last failure, reject with its error at once. Each wait starts when a call has failed, and <code>tries</code> is 1 or more.

{% practice 'drills/retry-with-a-growing-wait/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

<code>try</code> only catches what is thrown while it is running. What does <code>return task()</code> do with a promise?

</details>

<details>
<summary>Hint 2</summary>

<code>return await task()</code> keeps the rejection inside the <code>try</code>. The wait is a promise around <code>setTimeout</code>.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

Before retrying, ask whether the request is safe to repeat: a payment that timed out may have gone through. Real clients add a random part to the wait, so that thousands of them do not come back at the same moment, stop retrying errors that will not change, such as a 404, and respect a <code>Retry-After</code> header.

</details>

Related: [Idempotent Retries on POST](/idempotency-retry/).
