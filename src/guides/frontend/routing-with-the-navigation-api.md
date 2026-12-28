---
title: "Routing with the Navigation API"
description: "One event for links, back, forward and script navigation, what to leave to the browser, and how to drop a slow view the reader has left."
order: 26
checked: 2026-12-28
sources:
  - name: "MDN, Navigation API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Navigation_API
  - name: "MDN, NavigateEvent intercept()"
    url: https://developer.mozilla.org/en-US/docs/Web/API/NavigateEvent/intercept
  - name: "MDN, NavigateEvent signal"
    url: https://developer.mozilla.org/en-US/docs/Web/API/NavigateEvent/signal
  - name: "MDN, History API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/History_API/Working_with_the_History_API
cases: [back-button-shows-sending]
book: [25-client-routing, 48-url-state-and-deep-linking]
related: [frontend/fast-navigation-without-stale-pages, frontend/forms-that-help]
---

## In brief

A single page app has to catch every way of moving: link clicks, Back, Forward and code. With the History API that is several pieces of code. The Navigation API gives one `navigate` event and a way to take over.

## How it works

### One event

Listen for `navigate` on `window.navigation`. It fires for links, for script navigation and for Back and Forward. `event.intercept()` keeps the document and runs your handler, and the address bar changes as usual.

### What to leave alone

Return early if `event.canIntercept` is false, if only the hash changed, if it is a download, or if a form is posting and you have no handler for it. Cross-origin navigations cannot be intercepted.

### What the browser does for you

By default, `intercept()` resets focus after your handler finishes, and on Back it waits for the handler before restoring scroll. Return a promise that covers all your loading. The title, announcements and errors are still yours.

### A view the reader has left

`event.signal` aborts when the navigation is cancelled, for example by another one starting. Pass it to `fetch`, so an old response cannot overwrite a newer view.

### The first load

`navigate` does not fire for the page the reader arrived on. Render it from the server, or call your router once at start.

### Support

The API has been newly available across engines since January 2026. Older browsers need the History API or a full page load, which is a fine fallback when the server renders every route.

## Where it breaks in production

- A route works when clicked and returns 404 on reload, because the server never learned it.
- A slow response lands after the reader moved on.
- Focus stays on a removed link, or the screen reader hears nothing about the new view.
- Every navigation is intercepted, including files and other apps on the same domain.
- Scroll position is lost on Back because content arrived after the browser tried to restore it.

## Trade-offs

- A client router gives instant moves and shared state, and makes you responsible for focus, scroll, titles and errors.
- Plain links with server rendering give those for free.
- Your framework's router already does much of this. Know the platform so you can debug it.

## Interview questions

### What does a link click do in a single page app without a router? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A full navigation: the browser requests the new page and throws the current document away. A router stops that and renders the view itself, while the URL still changes.

**Follow-ups**

- What breaks if you use a div with a click handler instead of a link?

**Red flags**

- Not knowing that the server must answer the URL too.

</details>

### The reader clicks a slow view, then another. What can go wrong? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The first response can arrive last and replace the second view. Cancel it with the signal the navigation gives you, or check that the response still matches the current URL.

**Follow-ups**

- Is aborting the request enough if the handler does more work after it?

**Red flags**

- Fixing it with a delay.

</details>

### What must a router do that a full page load did by itself? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Update the title, move focus somewhere sensible, announce the new view, handle scroll on the way back, show loading and errors, and record the view for analytics.

**Follow-ups**

- Which of these does your framework leave to you?

**Red flags**

- Only mentioning the URL.

</details>

## Practise

**Exercise.** Save as `index.html`, run `python3 -m http.server` in that folder and open `http://localhost:8000/`. Use the links and Back, not reload: this simple server has no `/about` file, which is the first production fault above.

```html
<!doctype html>
<title>Router</title>
<nav><a href="/">Home</a> <a href="/slow">Slow</a> <a href="/about">About</a></nav>
<main>Home</main>
<script type="module">
  const wait = (ms, signal) => new Promise((done, fail) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', () => { clearTimeout(timer); fail(signal.reason); });
  });
  const views = {
    '/': async () => 'Home',
    '/about': async () => 'About',
    '/slow': async (signal) => { await wait(500, signal); return 'Slow'; },
  };
  window.started = Date.now(); // survives only if the page never reloads

  navigation.addEventListener('navigate', (event) => {
    if (!event.canIntercept || event.hashChange || event.downloadRequest !== null || event.formData) return;
    const view = views[new URL(event.destination.url).pathname];
    if (!view) return; // let the server answer
    event.intercept({
      async handler() {
        document.querySelector('main').textContent = await view(event.signal);
      },
    });
  });
</script>
```

**Expected result.** About and Back change the text without reloading. Click Slow and then About at once: the page stays on About. In the console, `window.started` keeps the same value through all of it.
