---
title: "Dependency order: what can run now"
description: "Order tasks that wait for one another and notice a loop. Predict, trace, put the lines in order, then write it in your browser."
order: 12
checked: 2026-12-29
lesson: dependency-order
sources:
  - name: "Python: graphlib, topological sorting"
    url: https://docs.python.org/3/library/graphlib.html
  - name: "GitHub Actions: jobs.<job_id>.needs"
    url: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
related:
  - coding/dependency-order
  - coding/graph-search
  - dsa/trees
---

## In brief

A build tool runs tasks that wait for one another. Before each round it looked through every task for those whose needs were all done. A project of a few dozen tasks built at once. A large workspace spent longer choosing tasks than running some of them.

```js
function stages(tasks) {
  const done = [];
  const out = [];
  while (done.length < tasks.length) {
    const ready = tasks
      .filter((task) => !done.includes(task.id) && task.needs.every((need) => done.includes(need)))
      .map((task) => task.id);
    if (!ready.length) return null;
    out.push(ready);
    done.push(...ready);
  }
  return out;
}
```

Every round looks at every task again, and searches the list of finished ones for each of them.

Count how many needs each task still waits for. When a task finishes, lower the count of those that need it. A count that reaches zero means ready, and nothing else has to be looked at.

## How it works

The tasks and their needs form a graph. An order in which every task comes after what it needs is called a topological order, and there is none if the needs go round in a loop. A GitHub Actions workflow says the same thing with `needs`.

### Predict

This version adds a newly freed task to the list it is walking. Task 2 needs 1 and task 3 needs 2. What does it return: `[[1],[2],[3]]`, `[[1,2,3]]` or `[[1]]`?

```js
function stages(tasks) {
  const waiting = new Map(tasks.map((task) => [task.id, task.needs.length]));
  const ready = tasks.filter((task) => !task.needs.length).map((task) => task.id);
  const first = [];
  for (const id of ready) {
    first.push(id);
    for (const task of tasks.filter((t) => t.needs.includes(id))) {
      waiting.set(task.id, waiting.get(task.id) - 1);
      if (waiting.get(task.id) === 0) ready.push(task.id);
    }
  }
  return [first];
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns `[[1,2,3]]`. The loop visits items added as it goes, so all three land in one stage. The order is right for running them one at a time and wrong for running a stage together. Keep the next stage in its own list.

</details>

### Trace it

Tasks 1 and 2 need nothing, 3 needs 1 and 2, 4 needs 3, and 5 needs 1. Tasks are finished in the order they become ready. After each one, how many did it free and how many are ready and not finished?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Task finished | Tasks it frees | Ready and not finished |
|---|---|---|
| 1 | 1 | 2 |
| 2 | 1 | 2 |
| 5 | 0 | 1 |
| 3 | 1 | 1 |
| 4 | 0 | 0 |

</details>

### Read a solution

```js
function stages(tasks) {
  // How many needs each task still waits for.
  const waiting = new Map(tasks.map((task) => [task.id, task.needs.length]));
  const unlocks = new Map(tasks.map((task) => [task.id, []]));
  for (const task of tasks) for (const need of task.needs) unlocks.get(need).push(task.id);
  // The stage of every task reached.
  const stage = new Map();
  let ready = tasks.filter((task) => !task.needs.length).map((task) => task.id);
  // Finish one stage and gather the next.
  for (let round = 0; ready.length; round += 1) {
    const next = [];
    for (const id of ready) {
      stage.set(id, round);
      for (const other of unlocks.get(id)) {
        waiting.set(other, waiting.get(other) - 1);
        if (waiting.get(other) === 0) next.push(other);
      }
    }
    ready = next;
  }
  // A task in a loop is never reached.
  if (stage.size < tasks.length) return null;
  const out = [];
  for (const task of tasks) (out[stage.get(task.id)] ??= []).push(task.id);
  return out;
}
```

The loop check costs nothing extra. A task inside a loop never reaches a count of zero, so fewer tasks get a stage than were given.

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
for (const task of tasks) for (const need of task.needs) unlocks.get(need).push(task.id);
for (const other of unlocks.get(id)) {
if (stage.size < tasks.length) return null;
function stages(tasks) {
const next = [];
}
}
const stage = new Map();
waiting.set(other, waiting.get(other) - 1);
const out = [];
const waiting = new Map(tasks.map((task) => [task.id, task.needs.length]));
for (const id of ready) {
ready = next;
if (waiting.get(other) === 1) next.push(other);
let ready = tasks.filter((task) => !task.needs.length).map((task) => task.id);
if (waiting.get(other) === 0) next.push(other);
for (const task of tasks) (out[stage.get(task.id)] ??= []).push(task.id);
const unlocks = new Map(tasks.map((task) => [task.id, []]));
stage.set(id, round);
}
if (stage.size === 0) return null;
for (let round = 0; ready.length; round += 1) {
}
return out;
```

</div>

## Where it breaks in production

- **A need that does not exist.** A renamed or deleted task leaves a name with nothing behind it. Check every name first and say which one is missing.
- **A loop with no name.** "There is a cycle" helps nobody. Report the tasks in it.
- **Running by stage.** A slow task holds back the whole next stage, though most of it may be free. Start each task as soon as its own needs are done.
- **A task that fails.** Decide whether those that need it are skipped or run anyway.
- **No limit.** A wide stage can start hundreds of tasks at once. Cap how many run.

## Trade-offs

| Way | Cost | Use when |
|---|---|---|
| Rescan all tasks each round | Grows with the square or worse | A handful of tasks |
| Count the waiting needs | Each task and need once | You want stages or a ready queue |
| Depth first, adding a task after its needs | Each task and need once | You want one order, not stages |
| A workflow engine | Its own overhead | Tasks must survive restarts and retries |

## Interview questions

### Order courses that have prerequisites. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I count the prerequisites of each course and keep a queue of those with none. Taking one lowers the counts of those that depend on it. If I finish with fewer than all of them, there is a loop. The work is linear in courses plus links.

**Follow-ups**

- How would you do it depth first, and where does a loop show?
- How many terms are needed if a term can hold any number?

**Red flags**

- Sorts by the number of prerequisites and calls it done.

</details>

### A workflow is stuck. How do you find the loop? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Those never freed are in a loop or behind one. I walk their needs depth first, marking what is on the current path, and the first edge back into the path gives the loop. I report it by name. Better still, I reject the change that introduces it.

**Follow-ups**

- Why is a visited set not enough?
- Where would you run this check?

**Red flags**

- Adds a depth limit and reports that.

</details>

### Run tasks with dependencies, at most four at a time. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A ready queue and a count of running tasks. While fewer than four run and the queue has one, I start it. When it settles, I lower the counts and add what became ready, then start more. A failure marks its dependents as skipped, and I detect a stall when nothing runs and tasks remain.

**Follow-ups**

- Which ready task should start first to finish soonest?
- The process restarts halfway. What do you need to have saved?

**Red flags**

- Runs stage by stage and waits for the slowest each time without noticing.

</details>

## Practise

**Exercise.** Write `stages` and run the tests. The last one is a chain of 50,000 tasks listed back to front, so looking at all of them each round runs out of time, and recursion runs out of stack.

Then write `affected(tasks, changed)`: the ids of the tasks that must run again when one task changes, in the order listed. Use a loop here too.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** All six tests pass in the first box and all four in the second.

**A second problem.** Come back on another day and solve this before you reread anything above. The job is new and the pattern is not.

<div class="lesson-step" data-step="again"></div>

<div class="lesson-static">

`finishTime(tasks)`. Each task has an id, takes (its minutes) and needs (the ids it waits for, all of them in the list). Any number of tasks can run at once, and a task starts the moment everything it needs is done. Return the minutes until all are done, or null if they can never all be done. One chain can be 50,000 tasks long.

</div>

The same walk orders build steps, recalculates spreadsheet cells and runs database migrations.
