---
title: "DevTools beyond console.log"
description: "Log without editing code, try a fix on a site you cannot deploy, and compare memory snapshots to find what is being kept."
order: 18
checked: 2026-12-28
sources:
  - name: "Chrome, Pause your code with breakpoints"
    url: https://developer.chrome.com/docs/devtools/javascript/breakpoints
  - name: "Chrome, Override web content and response headers"
    url: https://developer.chrome.com/docs/devtools/overrides
  - name: "Chrome, Record heap snapshots"
    url: https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots
  - name: "Chrome, Fix memory problems"
    url: https://developer.chrome.com/docs/devtools/memory-problems
cases: [resize-observer-loop, event-delegation-one-listener]
book: [19-memory-leaks]
related: [frontend/production-debugging, frontend/performance-round]
---

## In brief

Adding `console.log`, rebuilding and reloading is slow, and on a live site you cannot do it at all. DevTools can log from a running page, serve your edited copy of a file, and show which objects are still held.

## How it works

### Logpoints and conditional breakpoints

A logpoint prints a message from a line without pausing and without changing the source. A conditional breakpoint pauses only when an expression is true, which saves you from pressing resume two hundred times. Right click the line number in the Sources panel to add either.

### Local overrides

Override a file or a response header and DevTools serves your copy to your own browser, across reloads, with the cache disabled. It is how you test a header or a one line fix on a production page. Nobody else sees it.

### Heap snapshots

The Memory panel can record the objects that are reachable right now. It collects garbage first, so what you see is held on purpose or by mistake. Record one, do the action several times, record another, and use the Comparison view. A detached element is one that left the page but is still referenced. **Shallow size** is the object itself. **Retained size** is what would be freed if it went.

## Where it breaks in production

- Without source maps a minified bundle has short names and the right line is hard to find. Format the file first.
- An override is forgotten and you debug your own old copy for an hour. Check the Overrides tab.
- One snapshot shows a large number and no direction. Growth between snapshots is the evidence.
- The console itself keeps objects alive: something you logged cannot be collected.
- Extensions add their own objects. Profile in a clean browser profile.

## Trade-offs

- Logpoints are quick and vanish with your session. A log line your team needs belongs in the code.
- Overrides prove an idea and ship nothing.
- A heap snapshot is exact and large. Watching the node and listener counts in the Performance monitor is a cheap first check.

## Interview questions

### How do you log a value on a live site without deploying? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** Add a logpoint on the line in the Sources panel, with source maps if the code is minified.

**Follow-ups**

- What if the code runs before you can add it?
- What is a conditional breakpoint for?

**Red flags**

- Editing the bundle on the server.

</details>

### Memory grows each time a panel is opened and closed. How do you find why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** Snapshot, open and close it several times, snapshot again and compare. Look for detached elements and objects whose count grew by the number of times I repeated it, then follow what retains them. Usually a listener, a timer or a cache.

**Follow-ups**

- Why repeat the action more than once?
- How would an AbortController help?

**Red flags**

- Calling the memory leaked from a single snapshot.

</details>

### A fix needs a new response header from a team that releases monthly. How do you know it works before you ask? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Override the header in my browser, reload and check the behaviour, including the failure it is meant to stop. Then send the other team the exact header and the steps.

**Follow-ups**

- What does an override not prove?
- Who else sees it?

**Red flags**

- Asking for the change to find out whether it helps.

</details>

## Practise

**Exercise.** The same leak measured by a script. It needs `npm i playwright` and `npx playwright install chromium`. Save as `leak.cjs` and run `node leak.cjs`.

```js
const { chromium } = require('playwright');
const page_ = (fixed) => `<!doctype html><title>t</title><button id="add">Open and close panel</button><div id="host"></div><script>
document.getElementById('add').onclick = () => {
  const panel = document.createElement('div');
  panel.innerHTML = '<p>row</p>'.repeat(200);
  const stop = new AbortController();
  addEventListener('resize', () => panel.dataset.width = innerWidth, ${fixed ? '{ signal: stop.signal }' : 'undefined'});
  host.append(panel);
  panel.remove();
  stop.abort();
};
</script>`;
(async () => {
  const browser = await chromium.launch();
  for (const fixed of [false, true]) {
    const page = await browser.newPage();
    await page.setContent(page_(fixed));
    const cdp = await page.context().newCDPSession(page);
    const count = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return cdp.send('Memory.getDOMCounters');
    };
    const before = await count();
    for (let i = 0; i < 20; i++) await page.click('#add');
    const after = await count();
    console.log(fixed ? 'listener removed' : 'listener kept   ', 'nodes +' + (after.nodes - before.nodes), 'listeners +' + (after.jsEventListeners - before.jsEventListeners));
    await page.close();
  }
  await browser.close();
})();
```

**Expected result.** The first row shows about `nodes +8021` and the second `nodes +1`: twenty panels of 401 nodes were kept by their listeners. The listener counts include a few that are not yours, so compare the two rows. Then save the page from `page_(false)` as an HTML file, open it in Chrome and find the detached panels with two heap snapshots.
