---
title: Workers, processes and memory
description: When to use worker threads, what more processes give you, how a Node service runs out of memory and how to find the leak.
order: 8
checked: 2026-12-27
sources:
  - name: "Node.js 24: Worker threads"
    url: https://nodejs.org/docs/latest-v24.x/api/worker_threads.html
  - name: "Node.js 24: Command line options (--max-old-space-size)"
    url: https://nodejs.org/docs/latest-v24.x/api/cli.html
  - name: "Node.js 24: V8 (heap snapshots)"
    url: https://nodejs.org/docs/latest-v24.x/api/v8.html
  - name: "Node.js: Don't block the event loop (or the worker pool)"
    url: https://nodejs.org/en/learn/asynchronous-work/dont-block-the-event-loop
related:
  - backend/node-event-loop
  - backend/node-graceful-shutdown
---

## In brief

Worker threads run JavaScript in parallel inside one process, for work that keeps the CPU busy. More processes or more containers give you more event loops and keep a crash to one of them. Memory problems are mostly things you keep by accident.

## How it works

A worker has its own event loop and memory, and talks to the parent by passing messages. It can also share memory through a `SharedArrayBuffer`, or be handed an `ArrayBuffer`. Node's documentation says workers help with CPU heavy JavaScript and do not help much with I/O heavy work, which Node already handles without them.

Save this as `worker.mjs`:

```js
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { monitorEventLoopDelay } from 'node:perf_hooks';

const primes = (limit) => { let n = 0; for (let i = 2; i < limit; i++) { let p = true; for (let d = 2; d * d <= i; d++) if (i % d === 0) { p = false; break; } if (p) n++; } return n; };

if (!isMainThread) {
  parentPort.postMessage(primes(workerData));
} else {
  const measure = async (label, work) => {
    const delay = monitorEventLoopDelay({ resolution: 10 });
    delay.enable();
    await new Promise((r) => setTimeout(r, 50));
    const count = await work();
    await new Promise((r) => setTimeout(r, 50));
    delay.disable();
    console.log(label, '| primes', count, '| longest stall ms', Math.round(delay.max / 1e6));
  };
  const limit = 3_000_000;
  await measure('on the main thread', async () => primes(limit));
  await measure('in a worker       ', () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: limit });
    worker.once('message', resolve);
    worker.once('error', reject);
  }));
}
```

On an Apple M1 with Node 24 the longest stall was 430 ms on the main thread and 12 ms with the worker. Both found 216,816 primes. The worker made the server responsive, not the sum faster.

Starting a worker costs time and memory, so a real service keeps a small pool of them and queues jobs, with a limit on the queue.

**Memory.** V8 has a heap limit, which `--max-old-space-size` sets in MiB for the old generation. Buffers live outside that heap, so a process can be large while the heap looks small. In a container, the platform kills the process when it passes the container's limit, whatever V8 thinks.

## Where it breaks in production

### A cache with no limit

Save this as `leak.mjs` and run it with `node --max-old-space-size=64 leak.mjs`:

```js
const cache = new Map();
let i = 0;
setInterval(() => {
  for (let n = 0; n < 2000; n++) cache.set(`request-${i++}`, { body: 'x'.repeat(100) + i, at: Date.now() });
  if (i % 100000 === 0) console.log(i, 'entries, heap MB', Math.round(process.memoryUsage().heapUsed / 1e6));
}, 1);
```

It ends with `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`. Every module level map, array or set that only grows is this program running slowly. Give caches a maximum size and an expiry.

### Listeners and timers that are never removed

A listener added per request to a long lived object keeps that request's data alive. So does an interval that closes over it. Node warns when one emitter gets many listeners for the same event, and that warning is worth reading.

### The restart hides it

A leak that fills memory in a day looks like a service that restarts daily. Graph heap used after garbage collection over several days. A sawtooth is normal; a floor that rises is a leak. To find it, take two heap snapshots some time apart and compare what grew. A snapshot blocks the event loop and needs about twice the size of the heap in memory, so it can get the process killed. Take it from an instance that is out of traffic.

### Processes that share nothing

An in-memory rate limit, session or cache is per process. Behind a load balancer with four instances, a limit of 10 becomes 40. Put shared state in a shared store.

## Trade-offs

| Option | Good at | Watch for |
|---|---|---|
| Worker threads | CPU work in the same service | Copying large messages, pool and queue limits |
| Child processes | Running another program, isolating a crash | Start cost, passing data |
| More processes or containers | Using more cores, isolation, rolling restarts | State must live outside the process |
| A separate queue and worker service | Long jobs that may be retried | Another moving part, delivery guarantees |

## Interview questions

### Worker thread or another server? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A worker thread if the job is short, CPU bound and the caller waits for it. A queue with separate workers if it is long, can be retried, or should survive a deploy. The second also lets you scale the heavy work on its own.

**Follow-ups**

- What limits how many jobs wait?
- What happens to a job when the process is restarted?

**Red flags**

- A new worker for every request with no limit.

</details>

### How do you find a memory leak in production? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Confirm it is a leak: the low points of heap use keep rising under steady traffic. Check whether it is the heap or memory outside it, such as buffers. Take one instance out of traffic to snapshot it, put it back or replay load, then take it out and snapshot again. Compare the two and follow what keeps the growing objects alive. Snapshots contain user data, so handle them like a database dump.

**Follow-ups**

- Why take the instance out of traffic first?

**Red flags**

- Restarting on a schedule and calling it fixed.

</details>

### Your pods are killed but the heap graph is flat. Why? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The container limit counts the whole process: buffers, native modules, thread stacks and code, not only the V8 heap. Look at resident memory, find what allocates outside the heap, and set the heap limit low enough below the container limit that there is room for the rest.

**Follow-ups**

- How do unbounded concurrent uploads appear on this graph?

**Red flags**

- Setting the heap limit equal to the container limit.

</details>

## Practise

**Exercise.** Take `leak.mjs` and give the map a maximum of 10,000 entries, removing the oldest first. A `Map` keeps insertion order, so `cache.keys().next().value` is the oldest key.

**Expected result.** The program keeps running under the same 64 MiB limit, and heap use rises and falls around a steady level instead of climbing to the crash.
