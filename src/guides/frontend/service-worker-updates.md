---
title: "Service workers: how a new version takes over"
description: "A new service worker installs and then waits while old tabs stay open. What a reload does, what skipWaiting risks, and how to release safely."
order: 52
checked: 2026-12-29
sources:
  - name: "MDN, Using Service Workers"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
  - name: "web.dev, The service worker lifecycle"
    url: https://web.dev/articles/service-worker-lifecycle
  - name: "MDN, Cache: put()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Cache/put
  - name: "MDN, Response: clone()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Response/clone
cases: [service-worker-stale, the-release-that-waited-for-an-old-tab, indexeddb-offline-cache, offline-queue-sync]
book: [32-service-worker-cache, 33-offline-sync-conflicts]
related: [frontend/releasing-safely, frontend/production-debugging]
---

## In brief

A service worker sits between your pages and the network. That is what lets an app open offline, and also how an old build can keep serving people after you have released a new one.

## How it works

### First visit

The page registers the worker, which installs and activates. The page that registered it was loaded without it, and stays uncontrolled until a reload, unless the worker calls `clients.claim()`.

### A new version

The browser installs the new worker beside the old one. It waits while any page is still controlled by the old one. Reloading a single tab does not help, because the old page is still there while the next one is being fetched.

### Skipping the wait

`skipWaiting()` activates the new worker at once. Pages built by the old version are then served by the new one, so the two have to be compatible, or you ask the person and reload.

### Caching responses

A response body can be read once. To cache it and also return it, store a `clone()`. `cache.put` will store an error reply if you hand it one, so check the status first.

## Where it breaks in production

- A fix is deployed and people keep seeing the fault for days, because their tab never closed.
- `skipWaiting` swaps the worker under an open page, which then asks for a chunk the new cache does not have.
- An error page is cached and served as the app.
- Old caches are never deleted on activate and storage fills.
- A script pulled in with `importScripts()` is still served from the HTTP cache, so part of the update arrives late.

## Trade-offs

- Waiting is safe and slow. Skipping is fast and needs old and new to work together.
- Cache first opens instantly and shows old content. Network first is fresh and waits on a poor connection.
- An app that does not need to work offline may be better without a worker at all.

## Interview questions

### Why might a user still see the old version after you deploy? (junior)

<details>
<summary>Answer</summary>

**Strong answer.** A service worker or an HTTP cache is serving it. With a worker, the new one installs and waits until no page uses the old one.

**Follow-ups**

- Does a reload fix it?
- How can you check in DevTools?

**Red flags**

- Telling every user to clear their browser data.

</details>

### How would you offer an update to someone who keeps the app open all day? (mid)

<details>
<summary>Answer</summary>

**Strong answer.** A tab that never navigates may not check for updates, so call `registration.update()` now and then, for example hourly. Then notice the waiting worker, show a short message with a button, have the worker call `skipWaiting` when asked, and reload once it takes control. Keep unsaved input safe first.

**Follow-ups**

- What if they ignore the message?
- How do other open tabs react?

**Red flags**

- Reloading without warning.

</details>

### A bad worker has shipped. How do you get out? (senior)

<details>
<summary>Answer</summary>

**Strong answer.** Ship a replacement at the same URL that calls `skipWaiting()` on install, deletes the caches on activate and then serves from the network or unregisters. Make sure the worker file is fetched fresh, and watch how many clients still report the old version.

**Follow-ups**

- How would you have noticed?
- What do you test before the next release?

**Red flags**

- Deleting the worker file and hoping.

</details>

## Practise

**Exercise.** A tiny server releases version 2 while a tab is open. Predict each line. It needs `npm i playwright` and `npx playwright install chromium`. Save as `worker.cjs` and run `node worker.cjs`.

```js
const http = require('http');
const { chromium } = require('playwright');

let version = 1;
const server = http.createServer((req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.url === '/sw.js') {
    res.setHeader('content-type', 'text/javascript');
    return res.end(`
      self.addEventListener('fetch', (event) => {
        if (new URL(event.request.url).pathname === '/version') {
          event.respondWith(new Response('worker ${version}'));
        }
      });`);
  }
  res.setHeader('content-type', 'text/html');
  res.end('<!doctype html><title>app</title>');
});

server.listen(0, async () => {
  const origin = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  const context = await browser.newContext();
  let page = await context.newPage();
  const ask = () => page.evaluate(async () => (await fetch('/version')).text());
  const state = () => page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return { waiting: Boolean(reg.waiting), controlled: Boolean(navigator.serviceWorker.controller) };
  });

  await page.goto(origin);
  await page.evaluate(async () => {
    await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
  });
  console.log('first visit:', await state());
  await page.reload();
  console.log('after reload:', await ask());

  version = 2; // a release
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    await reg.update();
    const worker = reg.installing;
    if (worker) await new Promise((done) => worker.addEventListener('statechange', () => worker.state === 'installed' && done()));
  });
  await page.reload();
  console.log('reload after the release:', await ask(), await state());

  // Close the only tab the old worker controls, then come back.
  await page.close();
  page = await context.newPage();
  await page.goto(origin);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  console.log('new tab:', await ask(), await state());

  await browser.close();
  server.close();
});
```

**Expected result.** First visit: not controlled, nothing waiting. After a reload `worker 1`. After the release and another reload still `worker 1`, with `waiting: true`. Only the new tab says `worker 2`.
