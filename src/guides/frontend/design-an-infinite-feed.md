---
title: "Design an infinite feed that does not stall or lose your place"
description: "Page by cursor, ask again when the end stays visible, keep the DOM bounded, restore the position on return, and give people a way to reach the footer."
order: 70
checked: 2026-12-29
sources:
  - name: "MDN, Intersection Observer API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
  - name: "MDN, IntersectionObserver.observe"
    url: https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/observe
  - name: "MDN, content-visibility"
    url: https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility
cases: [infinite-scroll-footer, pagination-cursor, scroll-restoration-client-routing, intersection-observer-lazy]
book: [12-infinite-scroll, 11-virtualized-list, 164-scroll-anchoring]
related: [frontend/observers-intersection-resize-mutation, frontend/fast-navigation-without-stale-pages]
---

## In brief

A feed loads more as you near the end. The first version takes ten minutes. The second handles short pages, errors, the back button and a list that has grown to thousands of items.

## How it works

### Triggering

Watch a small element after the last item. The observer reports a change in whether it is visible. If a new page is too short to push it out of view, nothing changes and no report comes. Unobserve it and observe it again after each load, or check and load while it is still visible.

### Paging

Ask for items after a cursor, so new items at the top do not shift the pages. Allow one request at a time and show a retry when it fails.

### Size

Thousands of rows slow everything. Render only those near the view, or use `content-visibility` so off screen rows cost less.

### Coming back

Keep the loaded items and the position, or the back button returns to the top. Offer a "Load more" button where the footer matters.

## Where it breaks in production

- A large screen shows the first page and never loads the second.
- The same item appears twice after someone posts.
- A failed request retries in a loop.
- Opening an item and going back starts the feed again.
- The footer moves away each time you get close.

## Trade-offs

- Infinite scroll suits browsing. Pages suit finding something again.
- Virtualizing keeps memory low and breaks find in page for rows not rendered.
- Loading early feels smooth and spends data.

## Interview questions

### How do you know when to load more? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** An IntersectionObserver on an element after the list, with a margin so loading starts before the end is seen. A flag stops a second request while one is out.

**Follow-ups**

- Why not a scroll handler?
- When do you stop?

**Red flags**

- Polls the scroll position on a timer.
- Has no end state.

</details>

### On a tall monitor the feed loads one page and stops. Why? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** The end element stayed visible after the page arrived, so the observer had no change to report. Unobserve and observe again, or loop while it is visible and there is more.

**Follow-ups**

- How would you test it?
- What about an error?

**Red flags**

- Adds more items per page and calls it fixed.
- Scrolls the page by script.

</details>

### Design the feed for a social app. (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Cursor paging, a cache keyed by cursor, one request in flight, new items announced and added on request rather than moving the view, windowed rendering with measured heights and anchoring, position restored on return, and a keyboard and screen reader path that does not depend on scrolling.

**Follow-ups**

- How do you keep ads or inserts stable?
- What do you measure?

**Red flags**

- Appends forever.
- Ignores the back button.

</details>

## Practise

**Exercise.** The callback loads two rows each time the end is visible. Predict how many pages load with and without observing again. It needs `npm i playwright` and `npx playwright install chromium firefox`. Save as `feed.cjs` and run `node feed.cjs`.

```js
const { chromium, firefox } = require('playwright');

const html = `<div id="list"></div><div id="end" style="height:1px"></div>`;

(async () => {
  for (const type of [chromium, firefox]) {
    const browser = await type.launch();
    const page = await browser.newPage({ viewport: { width: 400, height: 600 } });
    await page.setContent(html);
    const run = (again) => page.evaluate(async (observeAgain) => {
      const list = document.getElementById('list');
      const end = document.getElementById('end');
      list.textContent = '';
      let pages = 0;
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || pages === 10) return;
        pages++;
        for (let i = 0; i < 2; i++) list.appendChild(document.createElement('p')).textContent = 'row';
        // unobserve() then observe() reports the target again, visible or not.
        if (observeAgain) { observer.unobserve(end); observer.observe(end); }
      });
      observer.observe(end);
      await new Promise((done) => setTimeout(done, 1000));
      observer.disconnect();
      return `${pages} pages, ${list.children.length} rows, end still on screen: ${end.getBoundingClientRect().top < innerHeight}`;
    }, again);
    console.log(type.name(), 'observe once :', await run(false));
    console.log(type.name(), 'observe again:', await run(true));
    await browser.close();
  }
})();
```

**Expected result.** Observing once loads 1 page and leaves the end on screen. Observing again loads 9 pages, until the end is off screen.
