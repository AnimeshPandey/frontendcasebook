---
title: "Counting what people saw: analytics in the browser"
description: "Why dashboards disagree with the database: pages that were never seen, events lost on the way out, double sends and blockers. With a test you can run."
order: 11
checked: 2026-12-28
sources:
  - name: "Chrome, Prerender pages in Chrome"
    url: https://developer.chrome.com/docs/web-platform/prerender-pages
  - name: "MDN, Navigator sendBeacon"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon
  - name: "Chrome, Page Lifecycle API"
    url: https://developer.chrome.com/docs/web-platform/page-lifecycle-api
cases: [defer-third-party]
book: [51-experimentation-and-metrics]
related: [backend/trustworthy-analytics-events, frontend/ab-tests]
---

## In brief

An analytics number is the end of a chain: something happened, the page noticed, sent it and the server kept it once. Each link can lose or repeat an event. Know which ones before anyone makes a decision from the total.

## How it works

### Define the event first

Write what happened, when it fires, what it carries and which system is the source of truth. Money comes from the server that took it, not from a click in the browser.

### Seen, not just loaded

Chrome can prerender a page the person has not opened. Scripts run. Count the view when `document.prerendering` is false, or when `prerenderingchange` fires.

### Leaving the page

Requests started while a page closes may be dropped. `navigator.sendBeacon` queues the data to be sent without delaying navigation, up to 64 KiB. Send on `visibilitychange` when the page becomes hidden; on phones that may be the last event you get.

### Once

Give each event an id when it is created and let the server drop repeats. This catches retries. A double click or a second copy of a tag makes a new id, so stop those where they start, or key on something stable such as the order number.

## Where it breaks in production

- A content blocker removes the collector, and the people who block it are missing from the funnel.
- A single page app counts the first view and no route change.
- A release renames a property and the old dashboard quietly goes to zero.
- Personal data ends up in a URL or a free text property.
- Bots and test accounts are in the totals.

## Trade-offs

- Sending at once loses less and costs more requests. Batching is cheap and loses the last batch unless you flush on hide.
- Server side events are reliable and blind to what the person saw.
- A schema checked in CI slows adding events and stops silent breakage.

## Interview questions

### The dashboard says 900 orders and the database says 1000. Where do you look? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The database is the truth for orders. The gap is events lost in the browser: blockers, pages closed before sending and errors before the tracking call. Compare by browser and release.

**Follow-ups**

- What if the dashboard is higher?

**Red flags**

- Adjusting the dashboard by a fixed factor.

</details>

### How do you send an event when the user leaves the page? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Queue it and flush with sendBeacon when visibility becomes hidden. Keep it small, and accept that some will still be lost.

**Follow-ups**

- Why not the unload event?

**Red flags**

- A synchronous request on unload.

</details>

### Design tracking for a checkout that a business will make decisions from. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Server events for orders and payments, browser events for the steps a person saw, a shared id, a written schema tested in CI, deduplication, consent handled first and a daily comparison between the two sources with an alert.

**Follow-ups**

- Who is told when they drift apart?

**Red flags**

- One client side tag as the only record of revenue.

</details>

## Practise

**Exercise.** A view that is counted once, and not for a prerendered page that nobody opened. Save as `pageview.mjs` and run `node pageview.mjs`. Then delete `|| doc.prerendering` and run it again.

```js
// Count a view once, and not while a page is only prerendered.
// A page opened in a background tab is still counted.
export function countViews(doc, send) {
  let sent = false;
  const count = () => {
    if (sent || doc.prerendering) return;
    sent = true;
    send({ name: 'page_view', id: crypto.randomUUID() });
  };
  if (doc.prerendering) doc.addEventListener('prerenderingchange', count, { once: true });
  count();
}

// A stand-in for document, so this runs in Node.
const page = (prerendering) => Object.assign(new EventTarget(), { prerendering });
const sent = [];

const normal = page(false);
countViews(normal, (e) => sent.push(e));
console.log('normal load:', sent.length);

const guessed = page(true);
countViews(guessed, (e) => sent.push(e));
console.log('prerendered, not opened:', sent.length);

guessed.prerendering = false;
guessed.dispatchEvent(new Event('prerenderingchange'));
console.log('then opened:', sent.length);
```

**Expected result.** It prints 1, 1 and then 2: the prerendered page is counted only when opened. Without the check the second line says 2, a view nobody saw.
