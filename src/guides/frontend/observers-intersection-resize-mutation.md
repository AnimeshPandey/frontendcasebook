---
title: "Observers: knowing what is visible, resized or changed"
description: "IntersectionObserver, ResizeObserver and MutationObserver report changes without polling. Intersection and resize observers call you when you start, a mutation observer does not, and each has a timing rule."
order: 56
checked: 2026-12-29
sources:
  - name: "MDN, Intersection Observer API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
  - name: "W3C, Resize Observer"
    url: https://www.w3.org/TR/resize-observer/
  - name: "MDN, MutationObserver: observe()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver/observe
  - name: "WHATWG, DOM Standard"
    url: https://dom.spec.whatwg.org/
cases: [intersection-observer-lazy, resize-observer-loop, mutation-observer-vs-polling, infinite-scroll-footer]
book: [11-virtualized-list]
related: [frontend/why-a-component-rendered, frontend/moving-work-off-the-main-thread]
---

## In brief

Three observers tell you when something came into view, changed size or changed in the DOM. You register what to watch and the browser calls you, so there is no timer and no scroll handler doing the measuring.

## How it works

### Intersection

Reports when a target crosses a threshold of visibility inside the viewport or a scrolling box. It also calls you once when observation starts, whether or not the target is visible, so read `isIntersecting` each time.

### Resize

Reports the size of an element, not of the window. It is delivered after layout and before paint. If your callback changes a size that would need another notification at the same depth of the tree or higher up, that one waits for the next frame and the window gets an error event saying the loop completed with undelivered notifications.

### Mutation

Reports changes to children, attributes or text, as you ask. Records are collected and delivered in one call, as a microtask, after your current script and before the next task. Ask for at least one of `childList`, `attributes` or `characterData`, and add `subtree` to watch below the node.

## Where it breaks in production

- An infinite list loads a page on start up because every callback is read as the marker coming into view.
- A page of results is so short that the marker stays visible. Nothing crosses a threshold again, so no more pages load.
- Layout code resizes the element it observes and error tracking fills with the resize loop message.
- A mutation observer on the whole document does heavy work on every batch of a busy page.
- Observers are never disconnected and keep doing work for a part of the page that is gone.

## Trade-offs

- An observer reports changes, not every frame. A value that must follow the scroll exactly needs a scroll driven animation or a scroll handler.
- If only the styling depends on size, a CSS container query needs no script.
- A mutation observer suits code you do not control. In your own code you already know when you changed the page.

## Interview questions

### Why use IntersectionObserver to load images as they approach, and not a scroll handler? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** The browser works out visibility and calls you when it changes, so you do not measure elements on every scroll event on the main thread. For plain images, `loading="lazy"` is simpler still.

**Follow-ups**

- What does the first callback tell you?
- How do you start loading early?

**Red flags**

- Calling getBoundingClientRect in a scroll loop
- Assuming the first call means visible

</details>

### An infinite list stops after the first page on a tall screen. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The marker at the end was visible and stayed visible after the page arrived, so there was no new crossing. After each load, check whether it is still visible and load again, or unobserve it and then observe it again, which reports its state once more.

**Follow-ups**

- How do you stop two loads at once?
- What marks the end of the data?

**Red flags**

- Adding a timer that polls
- No guard against parallel requests

</details>

### Error tracking shows the ResizeObserver loop message thousands of times. What do you do? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** It means a callback changed sizes that could not all be reported in the same frame. Find the observer, stop changing the observed element from its own callback, or move the change to the next frame and make sure it settles. Filter the message only after you know the layout does settle.

**Follow-ups**

- Why is it not a crash?
- How could this loop forever?

**Red flags**

- Filtering it without looking
- Wrapping the observer in try and catch

</details>

## Practise

**Exercise.** Predict the order of the three log entries, what the first intersection report says for an element far below the screen, and what the window hears. It needs `npm i playwright` and `npx playwright install chromium`. Save as `watch.cjs` and run `node watch.cjs`.

```js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent('<ul></ul><div style="width:100px">box</div><div style="height:3000px"></div><footer>end</footer>');

  console.log(await page.evaluate(async () => {
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const out = { order: [] };

    const seen = new IntersectionObserver(([entry]) => {
      out.firstReportForHiddenFooter = entry.isIntersecting;
    });
    seen.observe(document.querySelector('footer'));

    const list = document.querySelector('ul');
    new MutationObserver((records) => out.order.push(`observer, ${records.length} records`))
      .observe(list, { childList: true });
    setTimeout(() => out.order.push('timeout'), 0);
    for (let i = 0; i < 3; i += 1) list.append(document.createElement('li'));
    out.order.push('end of script');

    addEventListener('error', (e) => { out.error = e.message; });
    const box = document.querySelector('div');
    let width = 100;
    const sizes = new ResizeObserver(() => {
      // Resizing the observed element from inside its own callback.
      if (width < 103) box.style.width = `${(width += 1)}px`;
    });
    sizes.observe(box);
    await wait(300);
    return out;
  }));
  await browser.close();
})();
```

**Expected result.** The order is `end of script`, then one `observer, 3 records`, then `timeout`. The first report for the hidden footer is `false`. The window gets `ResizeObserver loop completed with undelivered notifications.`
