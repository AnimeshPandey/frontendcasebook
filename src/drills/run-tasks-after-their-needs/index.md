---
title: "Run tasks in dependency order"
description: "Start each task as soon as what it needs is done, and refuse cycles before running anything."
level: staff
topic: async
minutes: 30
order: 40
---

## The task

Each task is `{ id, needs: [ids], run }`. `run` receives the results of its needs as separate arguments, in the order listed, and returns a promise or a value. Write `runAll(tasks)` resolving to a `Map` from id to result. Start a task as soon as its needs are done, so independent tasks overlap. Reject before running anything if a need is unknown or there is a cycle. Reject when a task fails.

{% practice 'drills/run-tasks-after-their-needs/files', 'solve' %}


## Help

<details>
<summary>Hint 1</summary>

Check the graph first with a depth first walk that marks what is on the current path.

</details>

<details>
<summary>Hint 2</summary>

Keep a map from id to promise. A task promise is `Promise.all` of its needs, then `run`.

</details>

## After you solve it

<details>
<summary>Talk it through</summary>

This is the shape of a build tool and of an agent that plans tool calls. Ask what a failure should do to the rest: here other tasks keep running, and cancelling them needs a signal passed to `run`. Add a concurrency limit when the tasks hit one service.

</details>
