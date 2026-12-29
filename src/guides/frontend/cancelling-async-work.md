---
title: "Cancelling async work: AbortController, time limits and what stopping means"
description: "An abort signal lets a caller say stop. It only stops code that listens, and it does not undo work the server has already started."
order: 57
checked: 2026-12-29
sources:
  - name: "MDN, AbortController"
    url: https://developer.mozilla.org/en-US/docs/Web/API/AbortController
  - name: "MDN, AbortSignal.timeout()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static
  - name: "MDN, AbortSignal.any()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/any_static
  - name: "WHATWG, DOM Standard: aborting ongoing activities"
    url: https://dom.spec.whatwg.org/#aborting-ongoing-activities
cases: [fetch-race-abort, idempotency-retry]
book: [08-abort-races-and-stale]
related: [frontend/fast-navigation-without-stale-pages, frontend/autocomplete-round]
---

## In brief

A promise cannot be cancelled from outside. What the platform gives you is a signal: the caller raises it, and code that was handed it stops and reports why.

## How it works

### Controller and signal

`new AbortController()` gives a `signal` to pass along. Calling `abort()` marks the signal, and a `fetch` using it rejects with an `AbortError`. A signal that has aborted stays aborted, so make a new controller for the next attempt.

### Time limits

`AbortSignal.timeout(ms)` aborts with a `TimeoutError`. It counts active time, so it is paused while the page sits in the back and forward cache. `AbortSignal.any([...])` joins several signals and takes the reason of the first to abort.

### In your own functions

Accept a signal. Call `signal.throwIfAborted()` before starting, listen for `abort` while working, and remove the listener when done. A listener added after the abort never runs. `addEventListener` also takes a `signal`, which removes the listener when it aborts.

### What it does not do

Aborting closes your side. A request that has already arrived may be processed to the end.

## Where it breaks in production

- A slow first search answers after the second and replaces the newer results, because nothing aborted it.
- An aborted request shows an error message, because `AbortError` is handled like a failure.
- A person cancels an order, is told it was cancelled, and receives it.
- A helper is handed a signal and ignores it, so the work carries on.
- One controller is reused, and every request after the first abort fails at once.

## Trade-offs

- Aborting saves bandwidth and stops stale updates. For a write that must finish anyway, it is often better to let it run and ignore the answer if it is out of date.
- A short time limit fails requests on slow connections that would have worked.
- After an abort or a timeout on a write, you do not know whether it happened. A retry is only safe if repeating the write does no harm, or the server can recognise a repeat.

## Interview questions

### How do you cancel a fetch when the person leaves the screen? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Make an `AbortController`, pass its signal to `fetch`, and call `abort()` in the cleanup. Ignore the `AbortError` that follows.

**Follow-ups**

- What if there are several requests?
- Can you reuse the controller?

**Red flags**

- Setting a flag and saying the request stopped
- Showing an error to the person

</details>

### Your request can end by the person, a time limit or a real error. How do you tell them apart? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Combine the signals with `AbortSignal.any`. `AbortError` means the person or your code stopped it, say nothing. `TimeoutError` means too slow, offer a retry. Anything else is a failure to report.

**Follow-ups**

- What about a 500 reply?
- Where is the reason kept?

**Red flags**

- Treating every rejection the same
- Expecting fetch to reject on an error status

</details>

### Make a long calculation cancellable. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Take a signal, check it at the start, split the work into pieces and call `throwIfAborted()` between them after yielding, so the abort can be delivered. Heavier work can move to a worker that you terminate.

**Follow-ups**

- Why must you yield?
- What needs cleaning up?

**Red flags**

- Checking the signal inside a loop that never yields
- Leaving listeners behind

</details>

## Practise

**Exercise.** A tiny server takes orders while a client gives up in different ways. Predict each line. Save as `cancel.mjs` and run `node cancel.mjs` with Node 22 or later.

```js
import { createServer } from 'node:http';

let orders = 0;
const server = createServer((req, res) => {
  orders += 1; // the work starts as soon as the request arrives
  setTimeout(() => res.end('ok'), 200);
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/`;

const name = (p) => p.then(() => 'finished', (e) => e.name);

const user = new AbortController();
setTimeout(() => user.abort(), 50);
console.log('closed by the person:', await name(fetch(url, { method: 'POST', signal: user.signal })));
console.log('orders on the server:', orders);

console.log('too slow:', await name(fetch(url, { signal: AbortSignal.timeout(50) })));

const either = AbortSignal.any([new AbortController().signal, AbortSignal.timeout(50)]);
console.log('either one:', await name(fetch(url, { signal: either })));

let heard = false;
user.signal.addEventListener('abort', () => { heard = true; });
await new Promise((resolve) => setTimeout(resolve, 20));
console.log('listener added after the abort ran:', heard);

try {
  user.signal.throwIfAborted();
} catch (e) {
  console.log('throwIfAborted:', e.name);
}
server.closeAllConnections();
server.close();
```

**Expected result.** Closing by the person gives `AbortError`, and the server still has 1 order. The time limit and the combined signal give `TimeoutError`. The listener added afterwards does not run. `throwIfAborted` throws `AbortError`.
