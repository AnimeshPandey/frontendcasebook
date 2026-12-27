---
title: Python for TypeScript engineers
description: The traps that differ from JavaScript, async with asyncio and what type hints do and do not check, for interviews set in Python.
order: 3
checked: 2026-12-27
sources:
  - name: "Python: Programming FAQ"
    url: https://docs.python.org/3/faq/programming.html
  - name: "Python: Coroutines and tasks"
    url: https://docs.python.org/3/library/asyncio-task.html
  - name: "Python: typing"
    url: https://docs.python.org/3/library/typing.html
  - name: "Python: Free threading"
    url: https://docs.python.org/3/howto/free-threading-python.html
  - name: "Python: What’s new in 3.14"
    url: https://docs.python.org/3/whatsnew/3.14.html
related:
  - coding/concurrency-limit
  - backend/node-event-loop
---

## In brief

Many AI and backend roles run their interviews in Python. You already know closures, promises and an event loop. What changes is a handful of traps, different names for concurrency and a type system that the running program ignores. The samples need Python 3.11 or newer and were run on 3.13.

## How it works

| You know | In Python |
|---|---|
| `array`, `object`, `Map`, `Set` | `list`, `dict`, `dict`, `set` |
| `map` and `filter` | `[f(x) for x in xs if ok(x)]` |
| Spread and destructuring | `*rest`, `**options`, `a, b = pair` |
| `interface` | `Protocol` for a shape, `TypedDict` for a plain dict, or `dataclass` |
| zod | a validation library such as Pydantic |
| `package.json`, `node_modules` | `pyproject.toml` and a virtual environment |

Save this as `traps.py`:

```python
def add(item, bucket=[]):
    bucket.append(item)
    return bucket

def add_fixed(item, bucket=None):
    bucket = [] if bucket is None else bucket
    bucket.append(item)
    return bucket

print(add("a"), add("b"))
print(add_fixed("a"), add_fixed("b"))
print(bool([]), bool({}), bool("0"), 0 or "fallback")
a, b = [1, 2], [1, 2]
print(a == b, a is b)
print([f() for f in [lambda: i for i in range(3)]])
```

It prints:

```text
['a', 'b'] ['a', 'b']
['a'] ['b']
False False True fallback
True False
[2, 2, 2]
```

A default value is created once, when the function is defined, so the list is shared between calls. Empty lists and dicts are false, unlike empty arrays and objects in JavaScript. The string `"0"` is true in both. `==` compares values and `is` compares identity. The last line is the closure in a loop: every function sees the final `i`. Writing `lambda i=i: i` keeps each value.

### Async

An `async def` call returns a coroutine that does nothing until something awaits it or a task runs it. `asyncio.TaskGroup` is the close relative of `Promise.all`, with one difference that matters: when a task fails, the others are cancelled.

Save this as `aio.py`:

```python
import asyncio
import time

async def fetch(n, delay=0.1):
    await asyncio.sleep(delay)
    if n == 3:
        raise ValueError(f"item {n} failed")
    return n * 10

async def limited(items, limit):
    gate = asyncio.Semaphore(limit)

    async def one(n):
        async with gate:
            return await fetch(n)

    async with asyncio.TaskGroup() as group:
        tasks = [group.create_task(one(n)) for n in items]
    return [t.result() for t in tasks]

async def timer_fires_after(blocking):
    start = time.perf_counter()

    async def timer():
        await asyncio.sleep(0.1)
        return round(time.perf_counter() - start, 1)

    task = asyncio.create_task(timer())
    await asyncio.sleep(0)  # let the timer start
    if blocking:
        time.sleep(0.5)
    else:
        await asyncio.to_thread(time.sleep, 0.5)
    return await task

async def main():
    start = time.perf_counter()
    print(await limited([1, 2, 4, 5], 2), round(time.perf_counter() - start, 1))
    try:
        await limited([1, 2, 3, 4], 4)
    except* ValueError as errors:
        print("failed:", [str(e) for e in errors.exceptions])
    try:
        async with asyncio.timeout(0.05):
            await fetch(1, delay=1)
    except TimeoutError:
        print("timed out")
    print(await timer_fires_after(True), await timer_fires_after(False))

asyncio.run(main())
```

It prints:

```text
[10, 20, 40, 50] 0.2
failed: ['item 3 failed']
timed out
0.5 0.1
```

The last line is the event loop trap you know from Node. A blocking call made the 0.1 second timer fire after 0.5 seconds. Moving the call to a thread let it fire on time.

### Types

The Python runtime does not enforce type annotations. `def f(n: int)` accepts a string and fails later, or not at all. A type checker finds it before you run, and data from outside still needs a runtime check.

### Threads and the GIL

In the usual CPython build, a global interpreter lock lets one thread run Python code at a time. Threads help when the work waits on I/O. For CPU work use processes, or libraries that release the lock. A free threaded build without the lock arrived in 3.13 and is officially supported from 3.14, so say which build you mean. Such a build can turn the lock back on, for example when it imports an extension that is not marked as ready for it.

## Where it breaks in production

### A blocking library inside async code

An ordinary database or HTTP client called from a coroutine stops every other request in that process. Use an async client, or `asyncio.to_thread`.

### A task nobody holds

The asyncio docs warn that the event loop keeps only weak references to tasks. Keep the task from `create_task`, or use a task group, or it can disappear before it finishes.

### Swallowed cancellation

A bare `except:` around an await also catches `CancelledError`. If it does not raise it again, a timeout or shutdown no longer stops the work. Catch the errors you expect.

### Money in floats

As in JavaScript, `0.1 + 0.2` is not `0.3`. Use whole minor units, or `decimal.Decimal` built from strings, as in `Decimal("0.1")`. `Decimal(0.1)` copies the float’s error.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| `asyncio` | Many waiting connections on one thread | Every library on the path has to cooperate |
| Threads | Works with blocking libraries | Shared state needs locks |
| Processes | Uses all cores | Data is copied between them, more memory |
| Type hints with a checker | Errors found early | They check nothing while running |

## Interview questions

### What is wrong with `def add(item, bucket=[])`? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The default list is made once and shared by every call that does not pass one. Use `None` and make the list inside.

**Follow-ups**

- Where else does Python evaluate something once?

**Red flags**

- Saying Python copies defaults on each call.

</details>

### Call 1,000 URLs from Python without overloading the other side. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An async client, a semaphore for the limit, a task group or a set of workers, a timeout per call and retries with backoff for errors worth retrying. Say what happens to the rest when one fails, and choose that on purpose.

**Follow-ups**

- How do you keep partial results?
- What changes if each result needs heavy CPU work?

**Red flags**

- One thread per URL with no limit.

</details>

### A Python service is slow under load while CPU sits low. What do you check? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Something is blocking the event loop or a pool is exhausted: a synchronous client in a coroutine, a small thread or connection pool, one worker process. Measure loop lag and time waiting for a connection before changing anything. Check each core, because one full core can hide in a low average.

**Follow-ups**

- How would you find the blocking call?

**Red flags**

- Adding more processes before knowing what waits.

</details>

## Practise

**Exercise.** Write `fetch_all(items, limit, timeout)` over `fetch`, where item 5 takes one second. Keep the good results, and report each failure with its item and error type. Do not let one failure cancel the others. The timeout covers the call only, not the wait for a free slot.

**Expected result.** For items 1 to 6, limit 2 and a timeout of 0.3 seconds: results for 1, 2, 4 and 6, a `ValueError` for 3 and a `TimeoutError` for 5, in about half a second. Catch the errors inside each task, or the group cancels the rest.
