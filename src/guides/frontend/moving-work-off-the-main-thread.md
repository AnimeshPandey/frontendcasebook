---
title: "Moving work off the main thread"
description: "When to yield, when to use a worker, what it costs to send data across, and how to tell whether it helped."
order: 24
checked: 2026-12-28
sources:
  - name: "web.dev, Optimize long tasks"
    url: https://web.dev/articles/optimize-long-tasks
  - name: "web.dev, Use web workers to run JavaScript off the main thread"
    url: https://web.dev/articles/off-main-thread
  - name: "MDN, Using Web Workers"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
  - name: "MDN, Transferable objects"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Transferable_objects
  - name: "MDN, Scheduler yield"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
cases: [csv-export-main-thread, structured-clone-postmessage]
book: [05-long-tasks-and-yield, 27-web-workers]
related: [frontend/performance-round, frontend/production-debugging, frontend/fast-navigation-without-stale-pages]
---

## In brief

A page runs its script, layout and input handling on one thread. A task longer than 50 milliseconds is a long task, and a click waits behind it. First do less. Then break the work into pieces. Then move it to a worker.

## How it works

### Find the long task first

Record a profile in the Performance panel while you do the slow thing. Long tasks are marked. Look at what is inside before choosing a fix.

### Break it up

Yield now and then so that input can be handled. Use `scheduler.yield()` where it exists and a timer where it does not. On 28 December 2026 Safari did not support it.

```js
const pause = () => globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve));

async function inSlices(items, work, sliceMs = 8) {
  let start = performance.now();
  for (const item of items) {
    work(item);
    if (performance.now() - start > sliceMs) {
      await pause();
      start = performance.now();
    }
  }
}
```

### Move it to a worker

A worker has its own thread and no access to the DOM. Messages are copied, so large data costs time on both sides. Some objects, such as an `ArrayBuffer`, can be transferred instead: the memory moves and the sender is left with nothing.

The page script, `main.js`:

```js
const worker = new Worker(new URL("sum.worker.js", import.meta.url), { type: "module" });
worker.onmessage = ({ data }) => console.log("sum", data);

const numbers = new Float64Array(1_000_000).fill(1);
worker.postMessage(numbers.buffer, [numbers.buffer]);
console.log("left on the page", numbers.length);
```

The worker, `sum.worker.js`:

```js
self.onmessage = ({ data }) => {
  let sum = 0;
  for (const value of new Float64Array(data)) sum += value;
  self.postMessage(sum);
};
```

Yield when the work must touch the page. Use a worker for work on data alone: parsing, building a search index, compression, image processing. For canvas drawing, `OffscreenCanvas` lets a worker draw.

## Where it breaks in production

- A large object is copied to the worker and back, and the copying takes longer than the work did.
- Replies arrive late and an old search result replaces a new one. Send an id and drop stale replies.
- The worker throws and the page waits for ever. Handle `error` and `messageerror`, and set a time limit.
- A new worker is made for each keystroke, paying to start each time. Keep one.
- After a yield the data has changed or the user has moved on. Check before carrying on.

## Trade-offs

- A worker adds messages, a build entry and harder debugging. The total time can rise while the page stays responsive.
- Libraries such as Comlink hide the messages. They do not remove the cost of copying.
- Small slices respond sooner and finish later, because of the pauses between them.

## Interview questions

### What is a long task? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A task that holds the main thread for more than 50 milliseconds. While it runs, the page cannot respond to input or paint.

**Follow-ups**

- How do you find one?
- Is a fast machine a good test?

**Red flags**

- "Async functions never block."

</details>

### Worker or yielding: how do you choose? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Yield if the work needs the DOM or is a modest loop over data already on the page. Use a worker for heavy work on data alone, where the cost of sending it is small beside the work.

**Follow-ups**

- How would you measure that cost?
- What can be transferred?

**Red flags**

- A worker for everything.

</details>

### You moved parsing to a worker and the page got slower. Why? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** The result is probably a large object graph that is copied back on the main thread. Do more in the worker and send back only what the screen needs, or send a buffer and transfer it. Also check that the worker is reused.

**Follow-ups**

- How do you confirm the copy is the cost?
- Could the server send less?

**Red flags**

- Adding a second worker without measuring.

</details>

### Where should heavy computing live: main thread, worker or server? (staff)

<details>
<summary>Answer</summary>

**Strong answer.** It depends on the size of the data, how often it changes, privacy, the weakest device you support, and whether it must work offline. Measure on that device, and prefer not doing the work at all.

**Follow-ups**

- Who pays for each choice?
- What changes if the data is sensitive?

**Red flags**

- Choosing by which tool is newest.

</details>

## Practise

**Exercise.** Serve the two files above from a local server and load `main.js` as a module. Then remove the second argument of `postMessage` and reload.

**Expected result.** First: `left on the page 0`, then `sum 1000000`. Without the transfer list the data is copied: `left on the page 1000000`, then `sum 1000000`.
