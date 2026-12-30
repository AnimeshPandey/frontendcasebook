---
title: "Dependency order: what can run now"
description: "Order tasks that wait for one another and notice a loop. Predict, trace, put the lines in order, then write it in your browser."
order: 12
checked: 2026-12-30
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

### Why it works

Each task has a count of the needs still waiting. A task is ready when its count is zero, and finishing a stage lowers the counts of the tasks that need it.

Tasks in a loop wait for each other, so their counts never reach zero and they are never placed. Any task left over means there is a loop, given that every need names a real task.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Ready as soon as any need is done | `stages([{"id":1,"needs":[]},{"id":2,"needs":[1,3]},{"id":3,"needs":[2]}])` | `null` | runs until stopped |
| No check for tasks left over | `stages([{"id":1,"needs":[]},{"id":2,"needs":[3]},{"id":3,"needs":[2]}])` | `null` | `[[1]]` |
| The links are recorded backwards | `stages([{"id":1,"needs":[]},{"id":2,"needs":[1]},{"id":3,"needs":[2]}])` | `[[1],[2],[3]]` | `null` |
| Each task gets a stage of its own | `stages([{"id":1,"needs":[]},{"id":2,"needs":[]},{"id":3,"needs":[1,2]},{"id":4,"needs":[3]},{"id":5,"needs":[1]}])` | `[[1,2],[3,5],[4]]` | `[[1],[2],[5],[3],[4]]` |

In the first, the two tasks in the loop keep releasing each other.

### What it costs

Each task and each need is handled once, plus one pass to lay the result out. The extra memory holds a count, a list and a stage number for each task, and one list entry for each need.

The counts use a chain, where each task needs the one before. The first column counts map lookups and writes and the second counts items searched past.

| Tasks | Count the waiting needs | Rescan every round |
|---|---|---|
| 100 | 896 | 499,950 |
| 200 | 1,796 | 3,999,900 |
| 400 | 3,596 | 31,999,800 |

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

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| One valid order | Flatten the stages | `stages([{"id":1,"needs":[]},{"id":2,"needs":[]},{"id":3,"needs":[1,2]},{"id":4,"needs":[3]},{"id":5,"needs":[1]}])` | `[1,2,3,5,4]` |
| How many rounds with any number of workers | Return the number of stages | `stages([{"id":1,"needs":[]},{"id":2,"needs":[]},{"id":3,"needs":[1,2]},{"id":4,"needs":[3]},{"id":5,"needs":[1]}])` | `3` |
| Which tasks can never run | Return the ones with no stage | `stages([{"id":1,"needs":[]},{"id":2,"needs":[3]},{"id":3,"needs":[2]}])` | `[2,3]` |

The last list holds the tasks in a loop and any that wait behind one.

### When to use something else

- Tasks should start the moment they can: keep the counts and a ready queue, with no stages.
- Tasks must survive a restart: keep their state in a database or use a workflow engine.
- There are a handful of tasks: the plain rescan is easier to read.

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

### A build runs in stages, and one slow task holds up each stage. What do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I stop waiting for whole stages. I keep the waiting counts and start each task as soon as its own count reaches zero, up to the worker limit. With enough workers the build then takes as long as the chain of dependencies that takes the most time, so that chain is what I shorten or split. When workers are scarce I start the ready task with the longest chain behind it first. I would record each task's duration before changing anything.

**Follow-ups**

- How do you find the longest chain?
- A task is flaky and retried. What does that do to the plan?

**Red flags**

- Adds workers without looking at the chain.
- Sorts tasks by duration and ignores what waits on them.

</details>

### Design a job runner where jobs depend on each other, run on several machines and can fail. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each job is a row with its state and the number of needs still waiting. A worker claims a ready job with a lease that expires. Marking it done and lowering the counts of the jobs that wait happen in one transaction, and the counts are lowered only if this call is the one that changed the job to done. A crash then cannot lose a release, and a second run cannot release twice. A lease can expire while the worker is still running, so jobs must be safe to run twice. Retries are limited and spaced, a job that gives up marks what waits on it as blocked, and loops are refused when the run is submitted.

**Follow-ups**

- A worker finishes after its lease has expired. What happens?
- How do you cancel a run that has started?

**Red flags**

- Lowers the counts in a separate step from marking the job done.
- Assumes each job runs exactly once.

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

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Is this order allowed? (junior)

tasks is a list of { id, needs }, and order is a list of ids. Return true when order holds every task exactly once and each comes after everything it needs.

<details>
<summary>One solution</summary>

```js
function allowed(tasks, order) {
  const at = new Map(order.map((id, i) => [id, i]));
  if (order.length !== tasks.length || at.size !== tasks.length) return false;
  return tasks.every(({ id, needs }) => at.has(id) && needs.every((need) => at.get(need) < at.get(id)));
}
```

</details>

#### Packages that can never be installed (mid)

packages is a list of { id, needs }, and every need is in the list. A package can be installed once everything it needs is. Return the ids that never can be, because they are in a loop or depend on one, in the order listed.

<details>
<summary>One solution</summary>

```js
function stuck(packages) {
  const waiting = new Map(packages.map(({ id, needs }) => [id, needs.length]));
  const users = new Map(packages.map(({ id }) => [id, []]));
  for (const { id, needs } of packages) for (const need of needs) users.get(need).push(id);
  const ready = packages.filter(({ needs }) => needs.length === 0).map(({ id }) => id);
  for (const id of ready) {
    for (const user of users.get(id)) {
      waiting.set(user, waiting.get(user) - 1);
      if (waiting.get(user) === 0) ready.push(user);
    }
  }
  return packages.filter(({ id }) => waiting.get(id) > 0).map(({ id }) => id);
}
```

</details>

#### The order to drop the tables (mid)

tables is a list of { id, needs }, where needs names the tables its foreign keys point to. A table can be dropped only when no remaining table points to it. Return the order to drop them all, choosing the alphabetically smallest whenever several could go. There are no loops.

<details>
<summary>One solution</summary>

```js
function dropOrder(tables) {
  const pointing = new Map(tables.map(({ id }) => [id, 0]));
  for (const { needs } of tables) for (const need of needs) pointing.set(need, pointing.get(need) + 1);
  const needsOf = new Map(tables.map(({ id, needs }) => [id, needs]));
  const free = tables.map(({ id }) => id).filter((id) => pointing.get(id) === 0);
  const out = [];
  while (free.length) {
    free.sort();
    const id = free.shift();
    out.push(id);
    for (const need of needsOf.get(id)) {
      pointing.set(need, pointing.get(need) - 1);
      if (pointing.get(need) === 0) free.push(need);
    }
  }
  return out;
}
```

</details>

#### Needs that are already implied (senior)

In tasks, a need is redundant when the task would still depend on it through another of its needs. Return the redundant pairs as [task, need], in the order the tasks and their needs are listed. There are no loops and no need is listed twice.

<details>
<summary>One solution</summary>

```js
function redundant(tasks) {
  const needsOf = new Map(tasks.map(({ id, needs }) => [id, needs]));
  const known = new Map();
  const behind = (id) => {
    if (!known.has(id)) {
      const all = new Set();
      for (const need of needsOf.get(id)) {
        all.add(need);
        for (const further of behind(need)) all.add(further);
      }
      known.set(id, all);
    }
    return known.get(id);
  };
  return tasks.flatMap(({ id, needs }) => needs
    .filter((need) => needs.some((other) => other !== need && behind(other).has(need)))
    .map((need) => [id, need]));
}
```

</details>

#### Recalculate a sheet (staff)

cells is an object from a cell name to either a number or a list of cell names whose values it adds up. Every name in a list is a cell. Return an object with the value of every cell. A cell that is in a loop, or depends on one, has the value "#LOOP".

<details>
<summary>One solution</summary>

```js
function recalculate(cells) {
  const names = Object.keys(cells);
  const users = new Map(names.map((name) => [name, []]));
  const waiting = new Map();
  for (const name of names) {
    const parts = Array.isArray(cells[name]) ? cells[name] : [];
    waiting.set(name, parts.length);
    for (const part of parts) users.get(part).push(name);
  }
  const out = Object.fromEntries(names.map((name) => [name, '#LOOP']));
  const ready = names.filter((name) => waiting.get(name) === 0);
  for (const name of ready) {
    const cell = cells[name];
    out[name] = Array.isArray(cell) ? cell.reduce((sum, part) => sum + out[part], 0) : cell;
    for (const user of users.get(name)) {
      waiting.set(user, waiting.get(user) - 1);
      if (waiting.get(user) === 0) ready.push(user);
    }
  }
  return out;
}
```

</details>

</div>
