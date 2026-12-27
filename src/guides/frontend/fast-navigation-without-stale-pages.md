---
title: "Fast navigation without stale pages"
description: "Back and forward cache, prerendering with speculation rules and view transitions: what makes moving between pages feel instant, and what each can get wrong."
order: 15
checked: 2026-12-28
sources:
  - name: "web.dev, Back/forward cache"
    url: https://web.dev/articles/bfcache
  - name: "Chrome, Prerender pages in Chrome"
    url: https://developer.chrome.com/docs/web-platform/prerender-pages
  - name: "MDN, Speculation Rules API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Speculation_Rules_API
  - name: "MDN, View Transition API"
    url: https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API
cases: [view-transitions-spa, scroll-restoration-client-routing]
book: [80-prefetch-prerender-and-bfcache]
related: [frontend/analytics-you-can-trust, frontend/production-debugging]
---

## In brief

A page can be kept alive for Back, or prepared before the click. Both make navigation instant, and both break the old assumption that a page is loaded once, seen at once and thrown away after.

## How it works

### Back and forward cache

The browser may keep a whole page in memory, with its JavaScript state, and show it again on Back. `pageshow` fires with `persisted` true. Refresh anything that can have changed: the signed in user, a cart count, a spinner left running. Do not use `unload`, which stops some browsers from keeping the page.

### Prerendering

Speculation rules ask the browser to fetch or fully render a likely next page. Support is limited, so it must stay an improvement and never a requirement. Scripts in a prerendered page run before anyone sees it: hold analytics, and anything with side effects, until `prerenderingchange`. Never list links that change something, such as sign out.

### View transitions

The View Transition API animates from the old view to the new one. It does not load anything faster. Keep it short, skip it for people who ask for reduced motion and make sure the page works when it is absent.

## Where it breaks in production

- Back shows the signed out user their old account page.
- A "Submitting" button is still disabled after Back.
- Prerender rules match every link, so phones download pages nobody opens.
- A counter or an ad is counted for a page that was never shown.
- Two elements get the same view transition name and the animation is skipped.

## Trade-offs

- Eager prerendering is fastest and spends the user's data and your server's capacity.
- Keeping a page in memory is free speed and needs you to handle being resumed.
- Animation helps people follow a change and costs time on slow devices.

## Interview questions

### What happens to your JavaScript when a page comes from the back and forward cache? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is resumed, not run again. Variables keep their values and load handlers do not fire. `pageshow` does, with `persisted` set to true.

**Follow-ups**

- What would you refresh there?

**Red flags**

- Assuming every visit runs the startup code.

</details>

### How do you find out why a page is not restored? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Use the back and forward cache test in Chrome DevTools, and the `notRestoredReasons` field of the navigation entry where the browser provides it. Fix what you control, starting with unload listeners.

**Follow-ups**

- What about third party scripts?

**Red flags**

- Forcing a reload on every `pageshow`.

</details>

### You are asked to make a multi page shop feel like an app. What do you do? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Measure first. Keep pages eligible for the back and forward cache, add conservative speculation rules for the clearly likely next page, delay side effects until activation, then add short view transitions. Compare real navigation timings before and after.

**Follow-ups**

- When would you not prerender?

**Red flags**

- Rewriting as a single page app before measuring.

</details>

## Practise

**Exercise.** See a page come back from memory. Save as `bf.mjs`, run `node bf.mjs`, open the address in an ordinary browser window, press Add twice, follow Leave, then press Back.

```js
import { createServer } from 'node:http';

const page = (body) => `<!doctype html><meta charset="utf-8"><title>bfcache</title>${body}`;
const cart = page(`<button id="add">Add</button> <output id="n">0</output> <a href="/other">Leave</a> <p id="log"></p>
<script>
  add.onclick = () => { n.value = Number(n.value) + 1; };
  addEventListener('pageshow', (e) => { log.textContent = 'restored from memory: ' + e.persisted; });
</script>`);

createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html' }).end(req.url === '/other' ? page('<p>Press Back.</p>') : cart);
}).listen(8791, () => console.log('open http://localhost:8791'));
```

**Expected result.** The count still reads 2 and the line says `restored from memory: true`. Add `addEventListener('pageshow', (e) => { if (e.persisted) n.value = 0; })` and try again: the page now resets what should not survive. Some browser settings and automated test browsers turn the cache off, and then the count is 0 and the line says false.
