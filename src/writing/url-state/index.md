---
title: The URL is the source of truth for dashboard state
description: Keep tabs, filters, dates and drill-downs in the address so every view is a link. Read it field by field, or one bad link blanks the page.
date: 2026-12-26T23:30:00+05:30
tags: [architecture, routing, error-handling]
cases: [url-as-source-of-truth, choice-paralysis-filters]
---

{% casey "tldr" %}Put a dashboard's tabs, filters, dates and open record in the address and every view becomes a link people can share, bookmark and reload. Links go bad, though: tabs get renamed, pastes get cut off, records get deleted. Read each field on its own with a default to fall back to, rewrite the address to what's on screen, push history for navigation and replace it for typing, and re-read the address on Back. In my sample, a naive reader crashed on 5 of 10 bad links and the fixed one on none.{% endcasey %}

A dashboard has a lot of state that isn't data: which tab is open, which regions are ticked, the date range, what's typed in the search box, which page of the table, which order is open in the side panel. Keep that state in the address and the page gets a lot for free. Reload keeps your place. A colleague opens the link you pasted and sees what you saw. The Back button undoes the last thing you did.

The address also becomes something people type into, paste, edit and keep for months. So it has to cope with links nobody meant to make.

I built a small orders dashboard twice: a naive client that reads and writes the address the quick way, and a fixed one. Then I opened ten broken links on both and tried the Back button.

## Ten ways a link goes bad

None of these are exotic. A tab gets removed or renamed in a release and old bookmarks still point at it. Someone types a capital letter. A chat app cuts a long link in half. A record in a link gets deleted. The dates get edited by hand.

| Link | Naive client | Fixed client |
|---|---|---|
| A tab that was removed | Crashed | Opens the default tab |
| The tab name with a capital letter | Crashed | Opens Orders |
| A parameter renamed in a release | Opens the wrong tab | Opens Orders |
| A day that doesn't exist (`2026-02-30`) | Quietly starts on 2 March | Uses the default start date |
| A link cut off in the middle of a date | Crashed | Uses the default dates |
| Dates the wrong way round | "0 orders, $0" | Swaps them: 16 orders |
| A region that doesn't exist | "0 orders, $0" | Ignores it: all 30 orders |
| A link cut off in the middle of the region list | Crashed | Ignores the broken part |
| Page 9 of a 3-page table | "Page 9 of 3", empty table | Shows page 3 |
| An order that was deleted | Crashed | Closes the panel and says so |

The naive client crashed on 5 of the 10. A crash in a page's render function leaves the filters on screen and nothing under them, which looks like a dashboard with no data rather than a broken link:

![Two phone screens opened from a link to deleted order 10499. The naive client shows the tabs and filters and nothing else. The fixed client shows the same controls, a notice "Order 10499 isn't in this view." and the orders table.](images/deleted-order-375.png)

The other five links didn't crash, and their answers are worse in a way, because nothing looks broken. "0 orders, $0" for a region that doesn't exist is a confident statement about the business. A start date of 2 March, which is what `new Date('2026-02-30')` gives you in Chromium, is a filter nobody chose.

## Read one field at a time

The naive client reads the whole address in one go:

```js
return {
  tab: p.get('tab') || 'overview',
  regions: JSON.parse(p.get('regions') || '[]'),
  from: new Date(p.get('from') || DEFAULTS.from),
  page: Number(p.get('page') || 1),
  // …
};
```

Any field can throw, and one bad field takes down the whole page. The fixed client checks every field on its own and falls back to that field's default, so a bad date costs you the date and nothing else:

```js
export function readState(search) {
  const params = new URLSearchParams(search);
  const tab = (params.get('tab') ?? params.get('view') ?? '').toLowerCase();
  let from = isDay(params.get('from')) ? params.get('from') : DEFAULTS.from;
  let to = isDay(params.get('to')) ? params.get('to') : DEFAULTS.to;
  if (from > to) [from, to] = [to, from];
  const page = Number.parseInt(params.get('page') ?? '', 10);
  const order = params.get('order') ?? '';
  return {
    tab: TABS.includes(tab) ? tab : DEFAULTS.tab,
    regions: REGIONS.filter((r) => params.getAll('region').includes(r)),
    from,
    to,
    q: (params.get('q') ?? '').slice(0, 100),
    page: page >= 1 ? page : 1,
    order: /^\d{1,9}$/.test(order) ? order : null,
  };
}
```

Tab names are lower-cased and checked against a list. The old parameter name `view` still works, so links from before a rename keep opening the right tab. Regions are repeated parameters (`region=north&region=south`) checked against a list, not JSON, so a cut-off link loses a region instead of the page. A date has to be a real day: `isDay` parses it and checks that the result prints back as the same date, which rules out 30 February.

Some checks can only happen once the data is in. The page number is clamped to the last page when the table is drawn, and an order that isn't in the current view closes the panel with a notice instead of reading `undefined.id`.

{% casey "gotcha" %}`new Date()` is the wrong tool for checking a date from a URL. In Chromium it turned `2026-02-30` into 2 March without complaint and accepted `2026-12-0` until the page later called `toISOString()` and crashed. In Node, which uses the same engine, `2026-1` came back in local time, which in India is the evening of 31 December 2025. Check the format yourself and make sure the date round-trips.{% endcasey %}

## Write what's on screen

After reading, the fixed client writes the address back with `history.replaceState`, so the address bar always matches the page. A link with `?tab=Orders` becomes `?tab=orders`, and a link to page 9 of 3 becomes page 3. If someone copies the address next, they copy a link that works.

It also writes only what differs from the default. After opening the Orders tab, searching for "ann" and opening the first order, the naive client's address was 81 characters:

```text
?tab=orders&regions=%5B%5D&from=2026-12-01&to=2026-12-31&q=ann&page=1&order=10401
```

The fixed client's was 29:

```text
?tab=orders&q=ann&order=10401
```

A short link is easier to read in a chat message, and it keeps working when you change a default later, because it never recorded the old one.

## Make Back undo one thing

Every change in the naive client calls `history.pushState`, including each letter typed in the search box. After clicking Orders, typing "ann" and opening an order, getting back to the start took 5 presses of Back. The fixed client pushes a history entry for things that feel like navigation (a tab, a filter, a page, opening an order) and replaces the current entry while you type. The same steps took 2 presses.

The naive client has a second problem: it never listens for `popstate`. After one Back, its address no longer had the order in it, but the order panel was still open. The page and the address disagreed, and the next reload would show something different from what was on screen. The fixed client re-reads the address on every `popstate`, so one Back closed the panel.

```js
addEventListener('popstate', () => {
  state = readState(location.search);
  render();
});
```

{% casey "tip" %}Most routers give you a place to validate search params, such as `validateSearch` in TanStack Router or a schema in your loader. Use it, and give every field its own fallback instead of rejecting the whole object, or one bad field sends people to an error page for a link that was mostly fine.{% endcasey %}

## The results

| | Naive client | Fixed client |
|---|---|---|
| Broken links that crashed the page | 5 of 10 | 0 of 10 |
| Broken links that showed something wrong without crashing | 5 of 10 | 0 of 10 |
| Address after Orders, "ann" and one order | 81 characters | 29 characters |
| Back presses to get back to the start | 5 | 2 |
| One Back after opening an order | Panel stays open | Panel closes |

## How to test it

Download the [whole sample](/writing/url-state/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about 10 seconds and prints every link's result for both clients as JSON. `npm run serve` starts the dashboard on port 4177: `/` is the naive client and `/fixed` the fixed one. Paste any of the broken links after either and see what happens.
