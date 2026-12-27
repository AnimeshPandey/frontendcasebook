---
title: "Coding round: run tasks in dependency order"
description: "Group tasks into batches that can run together, name the cycle when there is one and talk about what happens after a failure."
order: 6
checked: 2026-12-27
sources:
  - name: "Python: graphlib, topological sorting"
    url: https://docs.python.org/3/library/graphlib.html
  - name: "GitHub Actions: workflow syntax, job dependencies"
    url: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
related:
  - coding/concurrency-limit
  - backend/sagas
---

## In brief

The prompt: here are tasks and what each one needs, in what order do they run? It is build steps, database migrations, a deploy pipeline or modules that import each other. The idea underneath is a topological order.

## How it works

Count how many things each task still waits for. Everything at zero can run now. When those finish, lower the counts of the tasks they unblock. If nothing is at zero and tasks remain, they wait on each other in a circle.

Save this as `plan.mjs`:

```js
// Groups tasks into batches: everything in a batch can run at the same time.
export function plan(deps) {
  const needs = new Map(Object.entries(deps).map(([task, on]) => [task, new Set(on)]));
  const unblocks = new Map([...needs.keys()].map((task) => [task, []]));
  for (const [task, on] of needs) {
    for (const d of on) {
      if (!needs.has(d)) throw new Error(`${task} needs unknown task ${d}`);
      unblocks.get(d).push(task);
    }
  }
  const left = new Map([...needs].map(([task, on]) => [task, on.size]));
  let ready = [...left.keys()].filter((task) => left.get(task) === 0);
  const batches = [];
  let done = 0;
  while (ready.length) {
    batches.push(ready.toSorted());
    done += ready.length;
    const next = [];
    for (const task of ready) {
      for (const u of unblocks.get(task)) {
        left.set(u, left.get(u) - 1);
        if (left.get(u) === 0) next.push(u);
      }
    }
    ready = next;
  }
  if (done < needs.size) throw new Error(`cycle: ${findCycle(needs, left).join(' needs ')}`);
  return batches;
}

// Every stuck task needs another stuck task, so following them must repeat.
function findCycle(needs, left) {
  const path = [];
  const seen = new Set();
  let task = [...left.keys()].find((t) => left.get(t) > 0);
  while (!seen.has(task)) {
    seen.add(task);
    path.push(task);
    task = [...needs.get(task)].find((d) => left.get(d) > 0);
  }
  return [...path.slice(path.indexOf(task)), task];
}
```

Save this as `plan-check.mjs`:

```js
import { plan } from './plan.mjs';

const pipeline = { install: [], lint: ['install'], build: ['install'], test: ['build'], deploy: ['test', 'lint'] };
console.log(JSON.stringify(plan(pipeline)));
for (const bad of [{ a: ['b'], b: ['c'], c: ['a'], d: ['a'] }, { build: ['instal'] }]) {
  try {
    plan(bad);
  } catch (error) {
    console.log(error.message);
  }
}
```

It prints:

```text
[["install"],["build","lint"],["test"],["deploy"]]
cycle: a needs b needs c needs a
build needs unknown task instal
```

Each task and each link is handled once, apart from sorting inside a batch, which is only there to make the output stable. Python ships this in the standard library as `graphlib.TopologicalSorter`, which raises `CycleError`.

## Where it breaks in production

### Batches waste time

A batch waits for its slowest task. Start each task as soon as its own needs are met.

### A task fails

Everything downstream must not run. Say which tasks were skipped and why. GitHub Actions, for one, skips the jobs that need a failed job unless you say otherwise.

### Hidden dependencies

Two tasks write the same file or table and nothing declares it. They pass in one order and fail in another.

### Too many at once

A wide batch starts hundreds of processes. Limit how many run at a time.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Batches | Easy to show and reason about | Idle time behind the slowest task |
| Start when ready | Faster | Harder to follow in logs |
| Sort within a batch | Same output every run | A little work |
| Depth first search | Short to write | Deep chains can overflow the stack |

## Interview questions

### What does your code do with a cycle? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It stops and names the loop, because an error that says only that a cycle exists leaves someone to find it by hand. The same goes for a dependency that does not exist.

**Follow-ups**

- Can a task need itself?

**Red flags**

- An endless loop, or a silent partial order.

</details>

### Why not finish one batch before the next? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A fast task's dependents would wait for unrelated slow ones. Keep a count per task, start it when the count reaches zero and limit how many run together.

**Follow-ups**

- Which ready task do you start first when slots are short?

**Red flags**

- Starting everything with `Promise.all` and ignoring the links.

</details>

### The pipeline takes forty minutes. Where do you look? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** First whether jobs are waiting for a runner. Then the longest chain by time, not the longest list of tasks: the run cannot be faster than that chain, even with unlimited machines. Split or cache the slow steps on it.

**Follow-ups**

- How would you compute that chain from this graph?

**Red flags**

- More parallel runners without measuring the chain.

</details>

## Practise

**Exercise.** Write `run(deps, work)` that starts each task as soon as its needs finish, and skips everything downstream of a failure.

**Expected result.** If `build` fails in the pipeline above, `lint` still finishes, `test` and `deploy` are reported as skipped and `run` says that `build` failed.
