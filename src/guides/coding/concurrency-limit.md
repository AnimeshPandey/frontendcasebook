---
title: "Coding round: run tasks with a concurrency limit"
description: "A common coding question solved in JavaScript and Python, with ordering, failure, cancellation and the tests an interviewer expects you to name."
order: 1
checked: 2026-12-27
sources:
  - name: "MDN, Promise.all()"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
  - name: "Node.js 24 documentation, AbortSignal"
    url: https://nodejs.org/docs/latest-v24.x/api/globals.html#static-method-abortsignalanysignals
  - name: "Python documentation, Coroutines and tasks"
    url: https://docs.python.org/3/library/asyncio-task.html
  - name: "Python documentation, asyncio synchronization primitives"
    url: https://docs.python.org/3/library/asyncio-sync.html
cases: [subagent-parallel-race, fetch-race-abort]
related: [system-design/rate-limiter]
---

## In brief

"Given a list of items and an async function, run it over all of them with at most `n` running at once." It appears as `mapLimit`, a promise pool or a task queue, and it is a fair model of real work: calling an API for 500 rows without opening 500 requests at once.

`Promise.all` over `items.map(task)` is the answer it is testing you to move past, because that starts everything immediately.

## How it works

Start `n` workers. Each takes the next index, awaits the task, stores the result at that index and loops. Results come out in input order however long each task takes.

JavaScript runs your code on one thread, so reading and advancing a shared counter with no `await` between them needs no lock. Save this as `map-limit.mjs`:

```js
// Run task over items, at most `limit` at a time. Results keep the input order.
// The first failure stops new tasks, signals running ones and waits for them to end.
export async function mapLimit(items, limit, task, { signal } = {}) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('limit must be 1 or more');
  const controller = new AbortController();
  const stop = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      stop.throwIfAborted();
      const i = next; // read and advance with no await between, so no two workers share an item
      next += 1;
      results[i] = await task(items[i], stop);
    }
  }

  // abort keeps the first reason it is given. Catching here means all() waits for every worker.
  const workers = Array.from({ length: Math.min(limit, items.length) }, () =>
    worker().catch((error) => controller.abort(error)),
  );
  await Promise.all(workers);
  stop.throwIfAborted(); // the first failure, or the caller's abort
  return results;
}
```

[`AbortSignal.any`](https://nodejs.org/docs/latest-v24.x/api/globals.html#static-method-abortsignalanysignals) joins the caller's signal with our own, so either one stops the pool. Node added it in 20.3.0 and 18.17.0.

And the tests, as `map-limit.test.mjs`, run with `node --test`:

```js
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { test } from 'node:test';
import { mapLimit } from './map-limit.mjs';

test('keeps order and never runs more than the limit', async () => {
  let running = 0;
  let peak = 0;
  const out = await mapLimit([30, 5, 20, 1, 10], 2, async (ms) => {
    peak = Math.max(peak, (running += 1));
    await sleep(ms);
    running -= 1;
    return ms * 2;
  });
  assert.deepEqual(out, [60, 10, 40, 2, 20]);
  assert.equal(peak, 2);
});

test('the first failure stops the queue and signals running tasks', async () => {
  const started = [];
  let cancelled = false;
  const run = mapLimit([1, 2, 3, 4, 5], 2, async (n, signal) => {
    started.push(n);
    if (n === 2) { await sleep(5); throw new Error('boom'); }
    await sleep(50, null, { signal }).catch((e) => { cancelled = true; throw e; });
  });
  await assert.rejects(run, /boom/);
  await sleep(80);
  assert.deepEqual(started, [1, 2]);
  assert.equal(cancelled, true);
});

test('it does not return while a task is still running', async () => {
  let finished = false;
  const stubborn = mapLimit([1, 2], 2, async (n) => {
    if (n === 1) throw new Error('boom');
    await sleep(30); // ignores the signal
    finished = true;
  });
  await assert.rejects(stubborn, /boom/);
  assert.equal(finished, true);
});

test('a caller abort is reported even if every task ignores it', async () => {
  const controller = new AbortController();
  const run = mapLimit([1, 2], 2, () => sleep(20), { signal: controller.signal });
  controller.abort(new Error('user left'));
  await assert.rejects(run, /user left/);
});

test('an empty list and a bad limit', async () => {
  assert.deepEqual(await mapLimit([], 3, async () => 1), []);
  await assert.rejects(mapLimit([1], 0, async () => 1), RangeError);
});
```

In Python 3.11 or later the same shape is a semaphore inside a task group:

```python
import asyncio


async def map_limit(items, limit, task):
    """Run task over items, at most `limit` at a time, keeping input order."""
    if limit < 1:
        raise ValueError("limit must be 1 or more")  # Semaphore(0) would wait for ever
    gate = asyncio.Semaphore(limit)

    async def one(item):
        async with gate:
            return await task(item)

    async with asyncio.TaskGroup() as group:  # one failure cancels the rest
        tasks = [group.create_task(one(item)) for item in items]
    return [t.result() for t in tasks]
```

Two differences are worth saying out loud. This version creates every task up front and lets the semaphore hold them back, and a failure reaches the caller wrapped in an `ExceptionGroup`.

## Where it breaks in production

### One failure, and the rest carry on

`Promise.all` rejects as soon as one promise rejects, and [does not cancel the others](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all). Hand it the workers as they are and your function reports failure while the rest keep taking items and writing to your database. That is why each worker above catches its error, aborts and returns: `all` then waits for everyone.

JavaScript cannot force a promise to stop, so the task has to take the signal and pass it on to `fetch` or its timer. A task that ignores it and never settles will hang the pool, so give each call a timeout.

Python differs by which tool you pick. [`asyncio.gather`](https://docs.python.org/3/library/asyncio-task.html#running-tasks-concurrently) leaves the other tasks running after a failure. A [task group](https://docs.python.org/3/library/asyncio-task.html#task-groups) cancels them.

### One failure should not sink the batch

For 500 rows you often want every result and a list of what failed. Catch inside the task and return `{ ok, value }` or `{ ok, error }`. Say which behaviour you are building before you write it.

### The limit is per process

Ten workers on each of eight servers is eighty calls in flight. If the other side allows twenty, the servers need to share the count, for example a semaphore in a shared store. A limit on requests per second is a different control, covered in the [rate limiter](/guides/system-design/rate-limiter/) guide.

### The list does not fit in memory

This version needs the whole array and keeps every result. For a large or endless source, read from an async iterator and write results out as they finish.

## Trade-offs

| Shape | For | Against |
|---|---|---|
| Fixed batches with `Promise.all` | A few lines | One slow item holds up its whole batch |
| Workers pulling from a shared index | Always `n` busy, keeps order | Slightly more code |
| Semaphore around each task | Reads well, reusable across call sites | All tasks are created up front |
| Queue service | Survives restarts, shared across machines | Another system to run |

## Interview questions

### Why is `items.map(task)` with `Promise.all` not enough? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** `map` calls `task` for every item at once, so a thousand items means a thousand requests in flight. `Promise.all` only waits; it does not schedule.

**Follow-ups**

- What would go wrong first with 10,000 items?
- In which order are the results?

**Red flags**

- Believing `Promise.all` runs promises one after another.
- "The browser will handle it" for a server script.

</details>

### Implement the limit, and keep the input order. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State the contract: order, failure behaviour, bad limits, empty input. Then workers and a shared index, storing by index. Explain why no lock is needed. Test the peak number running, not only the output.

**Follow-ups**

- What changes if `task` is synchronous?
- How would you report progress?

**Red flags**

- Pushing results as they finish.
- Starting the next item with `setInterval` polling.

</details>

### Add cancellation and timeouts. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Take an `AbortSignal`, combine it with an internal one, check it before each item and pass it to the task. Give each task its own timeout signal as well. Be clear that a task ignoring the signal still runs, and that cancelling a request does not undo work the server already did.

**Follow-ups**

- How do you retry one item without blocking a worker?
- How do you make the retried call safe to repeat?

**Red flags**

- Racing against a timer and calling that cancellation.
- Swallowing the original error.

</details>

### This now processes a million records overnight. What changes? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It needs to survive a crash: a durable queue or a checkpoint, items that are safe to run twice, a place for the ones that keep failing, a limit that adapts to the downstream system, and a progress and error rate someone can see.

**Follow-ups**

- How do you resume without redoing finished items?
- What do you alert on?

**Red flags**

- Running it from a laptop with no record of progress.
- Raising the limit until the other service complains.

</details>

## Practise

**Exercise.** Add `mapLimitSettled` that never stops on a failure and returns one `{ ok, value }` or `{ ok, error }` per item. Write its test first.

**Expected result.** With five items where the second throws, you get five entries in input order, the second with `ok: false`, and the peak number running is still the limit.
