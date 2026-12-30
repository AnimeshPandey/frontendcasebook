---
title: "Run many tasks, a few at a time"
description: "Run a list of async tasks with at most a set number in flight, and keep the results in order."
level: mid
topic: async
minutes: 20
order: 100
---

## The task

An export page fetches 400 records with <code>Promise.all</code>, and the server starts refusing requests. Write <code>runLimited(tasks, limit)</code>. Each task is a function that returns a promise. Run at most <code>limit</code> at a time, start the next as soon as one finishes, and resolve to the results in the order of the tasks. If a task fails, reject with its error and start no more.

{% practice 'drills/a-limit-on-work-in-flight/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Running them in groups of three waits for the slowest of each group. A free place should be filled at once.

</details>

<details>
<summary>Hint 2</summary>

Start <code>limit</code> workers. Each takes the next index from a shared counter until there are none left.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

The counter is safe without a lock: JavaScript runs one piece of code at a time, so <code>next++</code> cannot be taken twice. Say what a failure should do to the tasks already running: here they finish and their results are dropped, and stopping them needs a signal passed to each task. The printed answer also refuses a limit below 1, where nothing could ever run: decide what yours does. A real client also waits and retries when the server says it is busy.

</details>

Related: [async/await Looks Sequential (It Isn't)](/async-await-sequential-trap/).
