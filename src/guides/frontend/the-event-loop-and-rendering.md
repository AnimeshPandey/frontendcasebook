---
title: "The event loop: what runs next, and when the screen updates"
description: "A task runs to the end, then every microtask, and only then can the browser paint. That order explains frozen buttons and many ordering surprises."
order: 59
checked: 2026-12-29
sources:
  - name: "WHATWG, HTML: event loops"
    url: https://html.spec.whatwg.org/multipage/webappapis.html#event-loops
  - name: "MDN, Using microtasks"
    url: https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide
cases: [event-loop-one-thread, microtasks-before-render, inp-long-tasks, long-task-names-no-script]
book: [02-event-loop]
related: [frontend/moving-work-off-the-main-thread, frontend/performance-round]
---

## In brief

A page runs your JavaScript, handles input and paints on one main thread. The event loop decides what that thread does next. It takes one task, runs it to the end, empties the microtask queue, and then may update the screen.

## How it works

### Tasks

A click handler, a timer callback and a script that has just loaded are each a task. The browser does not interrupt one to start another, so a long task holds up input and painting.

### Microtasks

Promise reactions, code after an `await`, `queueMicrotask` and mutation observer callbacks are microtasks. They run as soon as the JavaScript stack is empty, before the next task and before the browser paints. A microtask that queues another keeps the queue busy, and nothing else happens until it stops.

### Rendering

The browser updates the screen between tasks, when it decides a frame is due. `requestAnimationFrame` callbacks run just before that update. A change to the DOM is visible to your code at once and to the person only after the next update.

### Giving the thread back

During long work, end the task now and then: split the work and schedule the rest with `setTimeout`, or with `scheduler.yield()` where it exists. That lets input in and gives the browser a chance to paint, without promising a frame. To show something before heavy work starts, await `requestAnimationFrame` and then a timer. Awaiting an already resolved promise does not do this, because the rest of the function is only a microtask.

## Where it breaks in production

- A spinner is shown and then heavy work runs in the same task, so the spinner never appears.
- A loop is split with resolved promises and the page is just as frozen as before.
- A retry that schedules itself as a microtask without end locks the tab.
- A test calls `element.click()` and passes, while a real click orders the listeners and promises differently.
- Code assumes a zero delay timer runs before the next animation frame.

## Trade-offs

- Splitting work keeps input responsive and makes the total time a little longer.
- A worker takes work off the main thread, and data has to be copied or transferred to it.
- Debouncing does less work and delays the answer. Yielding does all of it and lets input through.

## Interview questions

### What is logged first: a `setTimeout(..., 0)` callback or a resolved promise's `then`? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The `then`. It is a microtask and runs as soon as the current script finishes. The timer is a task, so it waits for the microtask queue to empty.

**Follow-ups**

- Where does code after `await` run?
- And `requestAnimationFrame` against the timer?

**Red flags**

- Says zero delay means immediately.
- Gives a fixed order between a timer and a frame.

</details>

### A button shows `Saving` only after the save has finished computing. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The text was changed in the same task that then did the work, so no frame could be painted in between. End the task before the heavy part, for example by awaiting a frame and then a timer, or move the work to a worker.

**Follow-ups**

- Why does `await Promise.resolve()` not help?
- How would you find the long task?

**Red flags**

- Adds a longer timeout without knowing why.
- Thinks a DOM change paints immediately.

</details>

### A menu closes wrongly only for real clicks, never in tests. Where do you look? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** At microtasks between listeners. For a real click the stack is empty after each listener, so that listener's promise reactions run before the next one. When a script calls `click()`, the stack is not empty, so all listeners run first. Make the logic not depend on that, or test with real input.

**Follow-ups**

- How does this affect `stopPropagation`?
- What would you change in the test suite?

**Red flags**

- Adds a `setTimeout` until it passes.
- Blames the framework without reproducing it.

</details>

## Practise

**Exercise.** Two listeners on one button. The first queues a timer and a microtask. Predict the order for a real click and for `click()` from a script. It needs `npm i playwright` and `npx playwright install chromium`. Save as `order.cjs` and run `node order.cjs`.

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<button>Go</button>');
  await page.evaluate(() => {
    const button = document.querySelector('button');
    window.log = [];
    button.addEventListener('click', () => {
      setTimeout(() => log.push('timeout'));
      Promise.resolve().then(() => log.push('microtask'));
      log.push('first listener');
    });
    button.addEventListener('click', () => log.push('second listener'));
  });

  await page.click('button'); // a real click
  await page.waitForTimeout(50);
  console.log('person:', (await page.evaluate(() => log.splice(0))).join(', '));

  await page.evaluate(() => document.querySelector('button').click());
  await page.waitForTimeout(50);
  console.log('script:', (await page.evaluate(() => log.splice(0))).join(', '));
  await browser.close();
})();
```

**Expected result.** For a real click the order is `first listener, microtask, second listener, timeout`. From a script it is `first listener, second listener, microtask, timeout`.
