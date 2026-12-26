---
title: Your users are running last week's frontend
description: A tab opened before a deploy keeps running the old code and asks for files the deploy removed. How to notice, tell the user, and reload once.
date: 2026-12-26
tags: [vite, build-tooling, error-handling]
cases: [deploy-skew-chunk-404, cache-control-static]
---

{% casey "tldr" %}A tab opened before your deploy keeps running the old build, and the first lazy page it opens asks for a file the deploy deleted. Check the live page's entry script every few minutes and on focus, show a small "new version" notice, and make the next link click a real page load. As a safety net, reload once on `vite:preloadError`, keyed to the build so it can't loop.{% endcasey %}

You ship on Thursday. Someone opened your app on Tuesday and never closed the tab. Their browser is still running Tuesday's JavaScript, and it will keep running it until they reload, which can take days for a tab people keep open all week.

Most of the time that only means they don't see the new button yet. The real trouble starts when they click into a part of the app they haven't opened since Tuesday. That page lives in its own file, the file has Tuesday's name, and Thursday's deploy removed it.

I built a small sample app to watch this happen in Chromium, Firefox and WebKit, then added the fixes one at a time. Every number below comes from that sample and a script that runs it.

## Why code splitting makes it worse

A Vite build names every file after a hash of its contents. I built the sample twice, as build A and build B. The only difference was the report page's heading: "Report, build A" or "Report, build B". The entry script went from `index-ByHsG_iR.js` to `index-DS8FZP3j.js`, and the report page's file from `report-C-F9Ab-f.js` to `report-qvo3TsnE.js`.

Those names let a server cache assets for a year (`Cache-Control: public, max-age=31536000, immutable`), because a changed file gets a new name. The HTML has no hash in its name, so it has to be `no-cache`. The [Vite docs](https://vite.dev/guide/build#load-error-handling) say the same: without it, "the old assets will be still referenced".

But the old tab already has build A's entry script in memory, and that script has the old file names written into it. When the user opens the report page, it asks for `report-C-F9Ab-f.js`. If the deploy replaced the folder, the server answers 404 and the import fails. Each browser words the error its own way:

| Browser | Error |
|---|---|
| Chromium | <code>Failed to fetch dynamically imported module: http://<wbr>localhost:&lt;port&gt;/<wbr>assets/<wbr>report-C-F9Ab-f.js</code> |
| Firefox | <code>error loading dynamically imported module: http://<wbr>localhost:&lt;port&gt;/<wbr>assets/<wbr>report-C-F9Ab-f.js</code> |
| WebKit | `Importing a module script failed.` |

Without code splitting the old tab would keep working, just out of date, because the whole app arrived in one file. With it, every page the user hasn't opened yet is a request for a file that may be gone.

{% casey "gotcha" %}Search your error tracker for all three messages. WebKit, the engine behind Safari, says only "Importing a module script failed.", with no file name, so a search for the Chromium wording misses every Safari user.{% endcasey %}

## Notice the deploy

The tab can find out it's stale by asking for the page again and comparing one line. The live HTML names the current entry script, and the tab knows which one it started with:

```js
const entryOf = (html) =>
  html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];

export function watchForDeploy({ every = 5 * 60_000, onNewVersion }) {
  const mine = entryOf(document.documentElement.outerHTML);
  let stale = false;

  async function check() {
    if (stale || document.visibilityState === 'hidden') return;
    try {
      const res = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' });
      const live = entryOf(await res.text());
      if (live && live !== mine) {
        stale = true;
        onNewVersion();
      }
    } catch {
      // Offline or mid-deploy: the next check tries again.
    }
  }

  const timer = setInterval(check, every);
  window.addEventListener('focus', check);
  return {
    isStale: () => stale,
    stop() {
      clearInterval(timer);
      window.removeEventListener('focus', check);
    },
  };
}
```

What each part is for:

- **No version file.** The entry script's name already changes when the code does, so there's nothing extra to write at build time. In the sample, only the report page's code differed between the builds, and the entry script still got a new name, because it refers to the report file by name.
- **`cache: 'no-store'`** makes the browser skip its own cache for this one request, so the check sees what the server is serving now.
- **Focus, then every five minutes.** Someone coming back to a tab after the weekend gets checked the moment they click into it. Hidden tabs skip the check, so tabs in the background don't poll your server all day.
- **It stops after the first hit.** Once the tab knows it's stale, there's nothing more to learn.

In two runs of the sample, the notice appeared 31 to 38 ms after the window got focus in Chromium, 34 to 66 ms in WebKit and 56 to 166 ms in Firefox. That's on a local server, so a real network adds its own time.

One limit: if a deploy changes only CSS, the entry script can keep its name. In my two builds the stylesheet had the same name both times. If your deploys can be CSS-only, compare the stylesheet link as well.

## Tell, don't yank

Reloading the page the moment a new build appears would throw away whatever the user was typing. The sample shows a small notice instead and leaves the timing to them:

![A phone-width page with Home and Report links and a dark notice at the bottom reading "A new version is out." with a Reload button](images/toast-375.png)

The notice appears inside a `role="status"` element that is on the page from the start. Screen readers announce changes inside a live region like that without moving focus, but [MDN](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions) advises setting up the region before its content changes. My first version unhid the status element and its text together, which is the case MDN warns about. The Reload button calls `location.reload()`.

People ignore notices, so the sample also makes the next navigation a real page load. The app's click handler normally takes over link clicks for client-side routing. Once the tab is stale, it lets the browser follow the link:

```js
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-link]');
  // A stale tab lets the browser load the next page for real.
  if (!link || deploy.isStale()) return;
  event.preventDefault();
  history.pushState(null, '', link.href);
  render();
});
```

The user clicks a link as usual, the browser loads the page from the server, and they arrive on the new build. In all three browsers that took exactly 2 page loads (the first visit and this one) and logged no errors.

In React Router the same switch is one prop. `reloadDocument` makes a `Link` behave like a plain `<a href>`:

```jsx
const [stale, setStale] = useState(false);
useEffect(() => watchForDeploy({ onNewVersion: () => setStale(true) }).stop, []);

<Link to="/report" reloadDocument={stale}>Report</Link>
```

{% casey "tip" %}Put the stale flag in one place, such as a context or a store, and read it in your own link component. Then every link in the app picks it up without anyone remembering to.{% endcasey %}

## The safety net: reload once

The check runs every few minutes, so there's a gap. Someone can click a link a minute after the deploy, before the tab knows. For that gap, Vite gives you an event. When a dynamic import fails, Vite's preload helper dispatches `vite:preloadError` on `window` with the original error in `event.payload`, and throws the error only if nobody called `preventDefault()`.

That makes a reload easy. Reloading in a loop is just as easy, so the guard remembers which build it already reloaded for:

```js
window.addEventListener('vite:preloadError', (event) => {
  const build = document.querySelector('script[type="module"][src]')?.src;
  if (sessionStorage.getItem('reloaded-for') === build) return;
  sessionStorage.setItem('reloaded-for', build);
  event.preventDefault();
  location.reload();
});
```

With the guard in place and no notice yet, clicking Report after the deploy reloaded the page and showed build B's report:

| Browser | Page loads | Click to build B's report, two runs |
|---|---|---|
| Chromium | 2 | 74 to 80 ms |
| Firefox | 2 | 340 to 740 ms |
| WebKit | 2 | 91 to 122 ms |

After the reload, the guard's key in `sessionStorage` held build A's entry script in all three browsers, so the reload came from the guard and not from the deploy check. The key is the entry script's URL, so the guard allows one reload per build. After the reload the tab runs build B, so when a later deploy removes B's files, the guard gets one more try.

### Why the key matters

The reload only helps if the reload gets new HTML. If a CDN or a service worker is still serving the old `index.html`, the reload brings back build A's entry script, which asks for the same missing file again.

I tested that by serving build A's HTML and entry script on top of build B's other files. A guard that reloads every time, with no key, reloaded the page 278 to 299 times in 3 seconds in Chromium, 231 to 267 in WebKit and 13 to 78 in Firefox, and would have kept going. With the key, it reloaded once, then let the error through, and the page showed "This page didn't load. Reload to try again." That message comes from a `catch` around the import, which is worth having for any lazy page:

```js
try {
  const { report } = await import('./pages/report.js');
  app.replaceChildren(report());
} catch {
  app.textContent = "This page didn't load. Reload to try again.";
}
```

{% casey "staff" %}Log the `event.payload` message and the entry script's name before you reload. Errors from tabs on the previous build are expected for a while after a deploy. Errors from pages that loaded after the deploy and still have the old entry script mean a CDN or service worker is serving old HTML.{% endcasey %}

## What I left out: keeping the old files

The checks above recover from the missing file. The other fix is to not delete it. If the deploy copies build B's assets next to build A's instead of replacing the folder, the old tab's request succeeds. In the sample, with both builds' files on the server, the stale tab opened the report page as "Report, build A" with no error and no reload.

That's the approach in the case [The Deploy That Broke Every Open Tab](/deploy-skew-chunk-404/): keep each build's files for an hour after the next one ships, and poll for a new version. It costs storage and a cleanup job, and the tab still runs old code until it reloads. I'd do both: keep old files so nothing breaks in the first hour, and use the notice and the guard to move tabs onto the new build.

The Vite docs also mention that some browsers now retry a failed module import instead of caching the failure, and [MDN](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/import) says the HTML spec requires failed fetches to be removed from the module map, so a later import can try again. That helps with a blip on the network. It doesn't bring back a file that was deleted.

## How to test it

You don't need a staging server to see any of this. The sample's `check.mjs` does it on one machine. Download the [whole sample](/writing/stale-tabs/sample.zip), then run `npm install`, `npx playwright install` and `npm run check`:

1. Build the app twice, with an environment variable that changes one line, and check the entry names differ.
2. Serve one build from a small Node server: HTML with `no-cache`, files under `/assets/` with a year of `immutable`, and a 404 for any asset that isn't there.
3. Open the app in a browser, then "deploy" by swapping the served folder to the other build.
4. Click a lazy link and count page loads, read the heading, and collect any `vite:preloadError` messages.

Playwright's `addInitScript` runs before the app's own code, so the script can switch the guard off for one run (an earlier listener that calls `stopImmediatePropagation()`) without any test-only code in the app. This is the WebKit part of its output. Chromium and Firefox have the same shape, and their numbers are in the tables above:

```json
{
  "webkit": {
    "noGuard": {
      "url": "/report",
      "main": "This page didn't load. Reload to try again.",
      "loads": 1,
      "errors": [
        "Importing a module script failed."
      ]
    },
    "guard": {
      "ms": 91,
      "loads": 2,
      "reloadedFor": "/assets/index-ByHsG_iR.js",
      "errors": []
    },
    "detect": {
      "toastMs": 34,
      "loads": 2,
      "errors": []
    },
    "staleHtml": {
      "loads": 2,
      "main": "This page didn't load. Reload to try again.",
      "errors": [
        "Importing a module script failed."
      ]
    },
    "naiveLoop": {
      "loadsIn3s": 267
    },
    "keepOld": {
      "h1": "Report, build A",
      "errors": []
    }
  }
}
```

Run it after you change your deploy script, your CDN rules or your service worker, since any of them can start serving old HTML.
