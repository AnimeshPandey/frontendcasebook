---
title: "Stop the page jumping: layout shift in a data-heavy dashboard"
description: A dashboard that fills in from five requests scored 0.335 for layout shift on a phone. Five fixes, measured one at a time, took it to 0, scrolling included.
date: 2026-12-26T17:30:00+05:30
tags: [performance-cwv, css-layout, testing]
cases: [font-loading-cls, skeleton-screens-perceived-speed, data-table-virtual-scroll]
---

{% casey "tldr" %}Measure layout shift with slow requests on a phone-sized screen, or you'll measure nothing. Put placeholders in the HTML at their final size, let cards below wait for the cards above them, give phone buttons their own row, and keep a tab bar that may or may not come hidden until its request settles, all under one 5 s deadline. Then check the virtual table while scrolling: a wrong row-height estimate shifts it on every wheel tick, and scrolling isn't an input that excuses it.{% endcasey %}

A dashboard page asks for its data in pieces. The header buttons depend on who you are, the tab bar on what you can see, the numbers on one query and the table on another. Each piece arrives when it arrives, and every time one lands it pushes the rest of the page down.

On a laptop on the office network you don't notice, because everything arrives in the same frame. On a phone on a slow connection the page jumps four times in the first two seconds, and a reader reaching for the orders table at 1.7 s lands on the activity list that just grew into its place.

I built a small dashboard to measure this, with no framework so the fixes carry anywhere: header buttons, a tab bar, four number cards, a "Latest activity" card and a virtual table of 2,000 orders. With no fixes it scored **0.335** for layout shift on a phone. Google's "good" line is 0.1. Five fixes, added one at a time, took it to **0**, and a sixth number I hadn't planned to measure, the shift while scrolling the table, went from **0.241** to **0**.

## Measure it the way a user meets it

Layout shift on your own machine is close to zero for the same reason the page feels fine there: the data comes back before the first paint. So the first job is making the page slow in the way a real visit is slow.

The sample's check adds 800 ms to every API request, plus a little more per endpoint so they land in a realistic order: the user at 900 ms, the tab bar at 1.1 s, the numbers at 1.3 s, the table at 1.5 s and the activity list at 1.7 s. It caps the page at 1 MB/s through Chrome DevTools Protocol, then measures at 375 × 812 and at 1440 × 900, three runs each, and keeps the worst.

```js
const cdp = await context.newCDPSession(page);
await cdp.send('Network.emulateNetworkConditions', {
  offline: false, latency: 0, downloadThroughput: 1_000_000, uploadThroughput: 1_000_000,
});
```

The score comes from the browser itself. A `PerformanceObserver` registered before the page's own scripts records every `layout-shift` entry, with the elements that moved:

```js
new PerformanceObserver((list) => {
  for (const e of list.getEntries()) {
    window.__shifts.push({ t: e.startTime, value: e.value, input: e.hadRecentInput });
  }
}).observe({ type: 'layout-shift', buffered: true });
```

Cumulative Layout Shift isn't the sum of every shift. [web.dev](https://web.dev/articles/cls) groups shifts into session windows, each with "less than 1-second in between each shift and a maximum of 5 seconds" in total, and the score is the worst window. Shifts within 500 ms of a tap, click or key press don't count. Scrolling isn't on that list.

```js
function cls(shifts) {
  let best = 0, sum = 0, start = -Infinity, last = -Infinity;
  for (const s of shifts.filter((x) => !x.input)) {
    if (s.t - last > 1000 || s.t - start > 5000) { sum = 0; start = s.t; }
    sum += s.value; last = s.t; best = Math.max(best, sum);
  }
  return best;
}
```

Each entry also has a `sources` list naming every element that moved and where it moved from, so the first run already told me where the 0.335 came from: the orders card, pushed down by everything above it, then the activity card, then the whole main area when the buttons and tab bar arrived.

![Two rows of four phone screenshots at 400, 1000, 1400 and 1800 ms. With no fixes, a "Loading…" line, the activity card and an empty orders card appear first and move down as buttons, tabs and numbers arrive. With all five fixes, the page shows only the heading, then the buttons on their own row, then the tabs and numbers, then the activity card and the table, each in its final place.](images/frames-375.png)

## Placeholders only help if they're in the first frame

The usual first fix is a placeholder the same size as the thing it stands in for. A number card is 104 px tall loaded, so its placeholder is 104 px tall too, and the four of them hold the space while the numbers load.

My first version added the placeholders from the page's script, the way most single-page apps render their loading state. The phone score got worse: **0.378**, up from 0.335. The HTML painted first with an empty section, then the script ran and inserted four 104 px boxes, and that insertion pushed both cards below it down the screen.

Moving them into the HTML fixed it:

```html
<section class="kpis" id="kpis">
  <div class="kpi is-loading"></div><div class="kpi is-loading"></div>
  <div class="kpi is-loading"></div><div class="kpi is-loading"></div>
</section>
```

With the placeholders in the first frame, the phone went from 0.335 to **0.188** and the desktop from 0.146 to 0.113. If your loading state comes from a client-rendered app, the same rule holds one level up: the shell the server sends should already have the boxes in it, at their final size.

## Cards below wait their turn

The placeholders held the numbers still. The two cards under them still moved, because "Latest activity" started as a one-line "Loading…" and grew to six rows, pushing the orders table down 198 px.

You can't always know a list's height before it loads. You can stop it from moving anything, though. A new element added below everything else on the screen isn't a shift: web.dev only counts the visible elements it moves. So the cards below the numbers stay out of the page until their data is in and every card above them is drawn.

```js
const deadline = new Promise((resolve) => setTimeout(resolve, 5000, null));
const settle = (request) => Promise.race([request.catch(() => null), deadline]);

drawKpis(await settle(summary));
drawActivity(await settle(activity));
document.querySelector('#activity').classList.add('is-ready');
drawRows((await settle(rows)) || []);
document.querySelector('#orders').classList.add('is-ready');
```

```css
.card:not(.is-ready) { display: none; }
```

The requests all start at once, at the top of the script. Only the drawing waits, so the table, which arrives at 1.5 s, draws at 1.7 s once the activity list above it is in. This was the biggest single gain: the phone went from 0.188 to **0.038** and the desktop from 0.113 to 0.007.

{% casey "gotcha" %}My first version gave each `settle()` its own 5 s timer. With the activity request never answering, the table showed at 6.4 s: the timer only started when the chain reached that card, after the tab bar and the numbers. One deadline created at the top of the script caps the whole page. The check now holds the activity request forever and fails unless the cards appear before 6 s.{% endcasey %}

Without the deadline, a card waiting on a failed request would never draw, which is worse than a card that jumps. After 5 s every card draws with whatever it has, and a failed request draws its empty or error state in place.

## Buttons that wrap on a phone

At 1440 px the "Export CSV" and "Invite" buttons fit beside the heading. At 375 px they don't, so the moment they arrive at 900 ms they wrap onto a second line and push the whole page down 46 px.

The fix is to decide in CSS where they go before they exist. On a phone they always get their own row, at their final height:

```css
.actions { min-height: 38px; }
@media (max-width: 600px) {
  .actions { flex-basis: 100%; }
}
```

The phone went from 0.038 to **0.021**. The desktop didn't change, because there was nothing to wrap.

## A tab bar that may not come

What's left is the tab bar. It shows only when the reader can see more than one view, so its space can't be reserved: reserve 43 px for a bar that never comes and the page jumps up instead.

So the page under it waits. Nothing below the header draws until the tab request settles, under the same 5 s deadline:

```js
drawTabs(await settle(tabs));
document.querySelector('main').classList.add('is-ready');
```

That took both sizes to **0** on load.

{% casey "gotcha" %}The tab bar is a `<nav hidden>` until it has tabs. My stylesheet gave `.tabs` `display: flex`, and an author `display` beats the `hidden` attribute, so an empty bar with its 1 px border and 12 px margin showed from the first frame. Add `[hidden] { display: none !important; }` to your base styles once.{% endcasey %}

Look at the bottom row of the screenshots and the cost is visible: the fixed page shows less early on. Before 1.1 s it shows the heading and the buttons and nothing else, where the page with no fixes shows a "Loading…" line and two empty cards. Every piece of data still appears at the same moment in both rows. The fixed page just doesn't draw a guess first.

## The table that shifts while you scroll

With the load at 0, I scrolled the table in the check, ten wheel ticks of 150 px, mostly to prove nothing moved. The phone scored **0.218** and the desktop 0.128.

The table is virtual: it draws only the rows in view, with a spacer row above them standing in for every row already scrolled past. The spacer's height is the number of rows above times an estimated row height of 36 px. The real rows were 49 px tall, because the cells had 12 px of padding the estimate didn't know about.

So every time a row scrolled out of view, the spacer grew by 36 px for a row that had taken 49. Every row still on screen moved up 13 px per row that left. Those rows are the same elements from one frame to the next, so the browser sees them move. Scrolling isn't "recent input", so the shift counts.

{% casey "staff" %}Two things can hide this from you. Scroll anchoring, on by default, corrects the scroll position when content above the anchor changes size: with it on, the score was 0, but ten 150 px ticks scrolled the table 1,110 px instead of 1,500. The reader feels a table that drags behind the wheel. And a list that re-creates every row on each paint scores 0 too, because a re-inserted node counts as new. Keyed rows that stay in place, as in a React list, are the ones that shift. The sample sets `overflow-anchor: none` on the table so the shift shows up in the score.{% endcasey %}

The fix is to make the estimate true. Either the rows are the height the virtual list assumes:

```css
td { height: 36px; padding: 0 8px; }
```

or the list measures each row as it renders and uses the real height. Both phone and desktop scrolled with **0** shift, and the table moved the full 1,500 px.

## The results

Every step gave the same score in all three runs.

| Step (each adds to the one above) | Phone load | Phone scroll | Desktop load | Desktop scroll |
|---|---|---|---|---|
| No fixes | 0.335 | 0.241 | 0.146 | 0.141 |
| Placeholders in the HTML | 0.188 | 0.241 | 0.113 | 0.141 |
| Cards below wait their turn | 0.038 | 0.218 | 0.007 | 0.128 |
| Room for the buttons on phones | 0.021 | 0.218 | 0.007 | 0.128 |
| Page waits for the tab bar | 0 | 0.218 | 0 | 0.128 |
| Rows as tall as the estimate | 0 | 0 | 0 | 0 |

Two things in that table surprised me. Placeholders, the fix everyone reaches for first, did less than holding the cards below back. And the scroll score was there the whole time, untouched by every load fix, and I only found it because I scrolled the table to prove it was fine.

{% casey "tip" %}Order the waiting by what the reader needs first. Here the activity list sits above the table, so the table waits for it. If the table is what people came for, move it up, or the slowest card above it sets when they can start.{% endcasey %}

## How to test it

Download the [whole sample](/writing/layout-shift/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It prints every step's scores as JSON and fails if the page with all five fixes scores 0.01 or more, on load or while scrolling. Two of its lines, from the run above:

```json
"anchoring": { "off": { "scroll": 0.141, "scrolled": 1500 }, "on": { "scroll": 0, "scrolled": 1110 }, "asked": 1500 },
"capMs": 5356
```

`npm run serve` starts the same server on port 4173 so you can watch it: open `/?mode=naive` and `/?mode=fixed` side by side in DevTools' phone view with network throttling on, or switch the fixes one at a time with `/?fix=size,order`.

The check runs in Chromium only. The `sources` on each shift, which name the elements that moved, are a Chromium feature, and that list is most of what made the measuring useful.
