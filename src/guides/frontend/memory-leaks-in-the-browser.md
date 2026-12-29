---
title: "Memory leaks in the browser"
description: "Something still holds a reference: a listener, a timer, a cache or a detached node. How to find it and how cleanup should be written."
order: 53
checked: 2026-12-29
sources:
  - name: "MDN, Memory management"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Memory_management
  - name: "MDN, addEventListener(), signal"
    url: https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener
  - name: "Chrome DevTools, Fix memory problems"
    url: https://developer.chrome.com/docs/devtools/memory-problems
cases: [closure-stale-state, event-delegation-one-listener]
book: [19-memory-leaks]
related: [frontend/production-debugging, frontend/devtools-beyond-console-log]
---

## In brief

The garbage collector frees what can no longer be reached. A leak is something your program can still reach and no longer needs.

## How it works

### What keeps things alive

A listener on `window` or `document` keeps its function, and everything the function closes over. A running interval does the same. A `Map` used as a cache holds its keys and values until you delete them.

### Detached nodes

A node removed from the page but still referenced by script stays in memory, along with its subtree. DevTools heap snapshots can show these.

### Cleaning up

Pass a `signal` to `addEventListener` and abort it when the part goes away: one call removes every listener that shares the signal. Clear timers, disconnect observers and close sockets in the same place.

## Where it breaks in production

- A dashboard left open all day gets slower every hour.
- Each visit to a route adds one more `resize` listener.
- A cache keyed by search text grows with every keystroke.
- A chart library instance is never destroyed.
- A closure in an error logger keeps the last large response.

## Trade-offs

- A bounded cache forgets and sometimes fetches again. An unbounded one is a leak with a good hit rate.
- `WeakMap` entries go when the key is no longer referenced elsewhere, and you cannot list them.
- Reloading a long lived screen now and then hides leaks. It does not fix them.

## Interview questions

### What is a memory leak in JavaScript, given there is garbage collection? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Memory that is still reachable and no longer useful, such as data held by a listener nobody removed.

**Follow-ups**

- Give two common causes.
- When does it matter?

**Red flags**

- Saying garbage collection makes leaks impossible.

</details>

### Memory grows each time a dialog opens and closes. How do you find the cause? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Take a heap snapshot, open and close several times, take another and compare. Look for objects that grow by the number of repeats and follow what retains them.

**Follow-ups**

- Why repeat several times?
- What is a retaining path?

**Red flags**

- Adding `delete` calls at random.

</details>

### How do you stop leaks returning across a large app? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Give every feature one cleanup point, such as an abort signal tied to its lifetime, lint for listeners without it, bound every cache, and add a test that repeats a flow and watches a count.

**Follow-ups**

- What do you measure in production?
- Which count is stable enough to assert on?

**Red flags**

- A scheduled reload as the whole plan.

</details>

## Practise

**Exercise.** A panel is opened and closed 50 times. It needs `npm i playwright` and `npx playwright install chromium`. Save as `leak.cjs` and run `node leak.cjs`.

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<div id="root"></div>');
  const session = await page.context().newCDPSession(page);
  await session.send('Performance.enable');

  const listeners = async () => {
    await session.send('HeapProfiler.collectGarbage');
    const { metrics } = await session.send('Performance.getMetrics');
    return metrics.find((m) => m.name === 'JSEventListeners').value;
  };

  // Open and close a panel 50 times, with and without cleanup.
  for (const cleanUp of [false, true]) {
    const before = await listeners();
    await page.evaluate((cleanUp) => {
      for (let i = 0; i < 50; i += 1) {
        const panel = document.createElement('div');
        document.getElementById('root').append(panel);
        const controller = new AbortController();
        window.addEventListener('resize', () => panel.offsetWidth, { signal: controller.signal });
        panel.remove();
        if (cleanUp) controller.abort();
      }
    }, cleanUp);
    console.log(cleanUp ? 'with cleanup:' : 'without cleanup:', (await listeners()) - before, 'listeners left');
  }
  await browser.close();
})();
```

**Expected result.** Without cleanup 50 listeners are left. With `controller.abort()`, 0.
