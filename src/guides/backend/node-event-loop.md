---
title: The event loop on a server
description: What runs when in Node, why one slow function delays every request, what the thread pool does and how to measure the delay.
order: 6
checked: 2026-12-27
sources:
  - name: "Node.js: The Node.js event loop"
    url: https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick
  - name: "Node.js: Don't block the event loop (or the worker pool)"
    url: https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop
  - name: "libuv: Thread pool work scheduling"
    url: https://docs.libuv.org/en/v1.x/threadpool.html
  - name: "Node.js 24: Performance measurement APIs"
    url: https://nodejs.org/docs/latest-v24.x/api/perf_hooks.html
related:
  - backend/node-streams-backpressure
  - backend/node-workers-and-memory
---

## In brief

In a browser, a long task freezes one person's tab. On a server, a long task delays every request that process is handling. Node runs your JavaScript on one thread and waits for the network without blocking it, so it serves many connections well until a function takes a long time to return.

## How it works

The loop goes round in phases, each with its own queue: timers, pending callbacks, poll (where I/O callbacks run), check (where `setImmediate` callbacks run) and close callbacks. Between callbacks Node runs the `process.nextTick` queue and then promise callbacks.

Save this as `order.mjs`:

```js
import { readFile } from 'node:fs';
readFile(new URL(import.meta.url), () => {
  setTimeout(() => console.log('timeout'), 0);
  setImmediate(() => console.log('immediate'));
  Promise.resolve().then(() => console.log('promise'));
  process.nextTick(() => console.log('nextTick'));
  console.log('sync');
});
```

On Node 24 it prints `sync`, `nextTick`, `promise`, `immediate`, `timeout`. Inside an I/O callback the check phase comes next, so `setImmediate` runs before any timer.

One detail changed with libuv 1.45.0, which arrived in Node 20: timers now run after the poll phase in each turn, where earlier versions ran them before it. Code that depended on the exact order of a timer and an immediate can behave differently.

**The thread pool.** Network sockets are handled by the operating system. Some other work cannot be, so libuv hands it to a small pool of threads: file system calls, `dns.lookup`, some `crypto` functions such as `pbkdf2` and `scrypt`, and most `zlib` work. The pool has 4 threads unless `UV_THREADPOOL_SIZE` says otherwise when the process starts.

Save this as `pool.mjs`:

```js
import { pbkdf2 } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const start = performance.now();
const done = [];
for (let i = 0; i < 8; i++) {
  pbkdf2('secret', 'salt', 600_000, 32, 'sha256', () => {
    done.push(Math.round(performance.now() - start));
    if (done.length === 8) console.log('finished at (ms):', done.join(', '));
  });
}
```

On an 8 core Apple M1 with Node 24 it printed two groups: four hashes at about 81 ms and four at about 157 ms. With `UV_THREADPOOL_SIZE=8` all eight finished between 105 and 113 ms. Your numbers will differ. The two groups are the point.

## Where it breaks in production

### One request is slow and all of them are

A large `JSON.parse`, a loop over every row, a synchronous file or hashing call, or a report built in one go holds the thread. Health checks time out, and the platform may restart a process that was only busy.

### A regular expression that takes forever

Some patterns take exponential time on certain input. Node's guide calls this REDOS. One crafted string can hold the loop while the match runs. Avoid nested repeats over user input, limit input length, and use plain string methods where they do the job.

### The pool fills up

Slow disk reads or password hashing can occupy all four threads. Then unrelated work that needs the pool, including `dns.lookup` for an outgoing call, waits behind them. The symptom is latency with a quiet CPU profile on the main thread.

### You cannot see it

Response time alone does not say whether the loop or the database is slow. Measure the delay itself. Save this as `lag.mjs`:

```js
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';

const delay = monitorEventLoopDelay({ resolution: 10 });
delay.enable();

const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };

setTimeout(() => block(200), 100);
setTimeout(() => {
  delay.disable();
  const ms = (ns) => Math.round(ns / 1e6);
  console.log('max delay ms:', ms(delay.max), '| p50 ms:', ms(delay.percentile(50)));
  console.log('loop utilisation:', performance.eventLoopUtilization().utilization.toFixed(2));
}, 600);
```

It reported a maximum of 204 ms for the 200 ms block, while the median stayed at 12 ms. Export the high percentiles and the maximum. An average hides a stall.

## Trade-offs

| When the work is | Option | Cost |
|---|---|---|
| Small and CPU bound | Keep it, but bound the input size | Nothing, if the bound holds |
| Long but splittable | Break it up with `setImmediate` between pieces | The whole job takes longer |
| Heavy CPU | A worker thread, or a separate service | Moving data, pool management |
| Waiting on I/O | Use the asynchronous call | None worth naming |
| Too much pool work | Raise `UV_THREADPOOL_SIZE` | Threads compete for the same cores |

## Interview questions

### Is Node single threaded? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Your JavaScript runs on one thread by default. The process is not: libuv has a thread pool for some I/O and crypto work, V8 has its own threads, and you can start worker threads. Network I/O uses the operating system and does not take a thread per connection.

**Follow-ups**

- Which of your calls use the pool?
- What happens to other requests during a synchronous call?

**Red flags**

- "Async means it runs in parallel."

</details>

### p99 latency rose but CPU and database times look normal. What do you check? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Event loop delay first, then the thread pool. A high delay points to synchronous work, which a CPU profile taken under load will name. A low delay with slow file, DNS or hashing calls points to a full pool. Also check what changed: larger payloads make the same code block for longer.

**Follow-ups**

- How would you reproduce it locally?
- What would you alert on so this is found before users report it?

**Red flags**

- Adding more instances without finding what blocks.

</details>

### When would you not choose Node? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When most of the work is heavy computation per request, or needs shared memory between many threads. Node can still front such a system and pass the work to workers or another service. The decision also depends on what the team can run at three in the morning, which often matters more than the benchmark.

**Follow-ups**

- What would you measure before deciding?

**Red flags**

- Choosing by a benchmark that does not look like the workload.

</details>

## Practise

**Exercise.** Add `monitorEventLoopDelay` to a small HTTP server. Add one route that calls `pbkdf2Sync` with 600,000 iterations and one that uses the asynchronous `pbkdf2`. Send twenty concurrent requests to each.

**Expected result.** With the synchronous call, the maximum delay grows to about the time of one hash or more, and a route that does nothing also becomes slow while the hashes run. With the asynchronous call the trivial route stays fast and the hashes finish in groups the size of the pool.
