---
title: Make every request fail and watch what people see
description: Fail each request on a screen four ways and write down what a person would see. In my sample the naive client got all 20 wrong. Here is the fix.
date: 2026-12-26T22:00:00+05:30
tags: [error-handling, testing, ux]
cases: [empty-state-action, von-restorff-error-state, dialog-element-native]
---

{% casey "tldr" %}Pick a screen, list the requests it makes, and make each one fail in turn: a server error, not found, no access, a dropped connection. Write down what the screen says, not what the console says. In my sample the naive client showed an empty list, a zero, an endless spinner, "Saved." and "Deleted." for failures it never mentioned. The fix: check loading, error, filtered-empty and truly empty in that order, retry only what can recover, and say "saved" only after the server does.{% endcasey %}

When a request fails, the browser console says so in red. The person using the page doesn't read the console. They read the page, and the page often says something else: that there's nothing here, that the number is zero, that their change was saved.

You can't see this by using the app, because on your machine the requests work. You have to make them fail on purpose, one at a time, and look. I call that a failure sweep, and it takes a short script.

I built a small dashboard to show what a sweep finds: an events list with a search box, a usage number, an alerts panel, a Save button and a Delete button. It has a naive client, written the way a lot of real screens are written, and a fixed one.

## The sweep

Each part of the page makes one request. For each request, the sweep opens a fresh page, makes that request fail, waits 5 seconds and reads what the part says. Four kinds of failure cover most of what a real network does:

```js
const KINDS = { 'server error (500)': 500, 'not found (404)': 404, 'no access (403)': 403, 'dropped connection': 'drop' };

await context.route(target.pattern, (route) =>
  status === 'drop'
    ? route.abort('connectionreset')
    : route.fulfill({ status, contentType: 'application/json', body: '{"error":"failed"}' }),
);
await page.goto(url);
if (target.act) await target.act(page);
await page.waitForTimeout(5000);
const text = await page.locator(`[data-section="${target.section}"] .body`).innerText();
```

Five parts and four failures make 20 cells. I counted a cell as honest only when the page said it had failed. Anything else, an empty list, a zero, a success message, counted as untrue, and a spinner still going after 5 seconds counted as still loading.

The naive client had 16 untrue cells and 4 still loading. The fixed client said it had failed in all 20.

![Two phone screens with the events, usage and alerts requests all failing with a server error. The naive client shows "No events yet.", "0 requests" and "Loading…". The fixed client shows "Couldn't load this. The server had a problem." with a Try again button in each of the three parts.](images/three-failures-375.png)

## Errors drawn as empty states

The events list said "No events yet." for every failure: a server error, a missing endpoint, no access, a dropped connection. The usage panel said "0 requests" for all four.

Both come from a line that looks responsible:

```js
const items = await fetch(url).then((r) => (r.ok ? r.json() : [])).catch(() => []);
```

The fallback keeps the page from crashing, and it also makes the page lie. "No events yet" is a statement about the data, and the data was never read. Someone who sees it thinks their events are gone, or that nothing happened this week, and acts on that. A zero is worse, because a zero looks measured.

## Retries that never stop

The alerts panel retries every 2 seconds when its request fails, and it shows "Loading…" until it works. With a server error it sent 10 requests in 20 seconds. With "no access" it sent the same 10, because it doesn't look at the status. A 403 won't turn into a 200 by asking again; the person needs to be told they don't have access.

The fixed client retries twice, after 1 second and then 2, and only for server errors and dropped connections. Over the same 20 seconds it sent 3 requests for the server error and 1 for "no access", then showed a message.

## A confirm that never asks

The Delete button asks first, with `window.confirm()`. At the top level of the page that works: one dialog, one DELETE request.

Then I put the same page inside a sandboxed iframe, the way an app is often embedded in someone else's product, with `allow-scripts allow-same-origin allow-forms` and no `allow-modals`. The button did nothing: no dialog, no request and no message on the page. The only trace was a line in the console: "Ignored call to 'confirm()'. The document is sandboxed, and the 'allow-modals' keyword is not set."

{% casey "gotcha" %}`confirm()` doesn't throw when it can't show a dialog. The [HTML spec](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#dom-confirm) says it returns `false`, which your code reads as "the person said no". That happens in a sandboxed iframe without `allow-modals`, and whenever the browser is set to ignore dialogs. A `<dialog>` element isn't affected: MDN notes that opening one is allowed with or without `allow-modals`. The fixed client's Delete used one, and it worked inside the iframe.{% endcasey %}

## Fake success

The naive Save button sends its request and shows "Saved." 600 milliseconds later, whatever the server says. All four failures got "Saved.", and the setting was never stored.

Delete did the same in a different shape: it sent the request, ignored the answer, removed the row and said "Deleted." Reload the page and the row is back, which is how people find out, usually days later.

The fix is to wait for the answer and say "Saved." only when the server has said yes:

```js
show('settings', 'Saving…');
try {
  await send('POST', '/api/settings', { weekly: true });
  show('settings', 'Saved.');
} catch (error) {
  show('settings', `Not saved. ${REASONS[error.kind]}`);
}
```

## The fix pattern

Every load in the fixed client goes through one `send()` that turns the response into one of four kinds of failure: no access (403), not there (404), a server problem, or no connection. Each kind gets its own sentence, so the person knows whether trying again can help.

Then each part checks its states in one order: loading, error, filtered-empty, truly empty.

```js
show('events', 'Loading…');
try {
  const items = await withRetries(() => send('GET', `/api/events?q=${encodeURIComponent(q)}`));
  if (items.length) show('events', list(items));
  else show('events', q ? `No events match "${q}".` : 'No events yet.');
} catch (error) {
  failed('events', error, sturdy.events);
}
```

The order matters because each state hides the next one if you check it too late. An error checked after the empty check becomes "No events yet." A search with no results checked as "truly empty" tells someone their data is gone when they only typed a word that matches nothing. With the API working, I searched for "invoice": the naive client said "No events yet."; the fixed one said `No events match "invoice".`

`failed()` adds a "Try again" button for server and network failures, after the two automatic retries. For no access and not found it doesn't, because the same request will get the same answer.

{% casey "tip" %}To find the requests a screen makes, load it once with nothing failing and log every request your API answers. That list is the sweep. Add the clicks for buttons that send something, because a Save that fails is the case nobody tries by hand.{% endcasey %}

## A one-page checklist

For every request on the screen, fail it four ways and check:

- **The page says it failed.** Not an empty list, not a zero, not a spinner that never ends.
- **It says which failure.** No access, not there any more, a server problem and no connection need different words, and only the last two get a retry.
- **Retries stop.** A few, with a growing wait, and none for a 403 or 404.
- **Success waits for the server.** "Saved." and "Deleted." come after a successful answer, never after a timer.
- **Confirmations don't depend on `confirm()`.** Use a `<dialog>` or your own confirm step, and test the page inside a sandboxed iframe if anyone embeds it.
- **Empty and filtered-empty are different.** "No events yet." and `No events match "invoice".` mean different things.

## The results

The same for every kind of failure unless the cell says otherwise. "Requests" counts the requests for that part within the 5 seconds.

| Part | Naive client | Fixed client |
|---|---|---|
| Events list | "No events yet." | "Couldn't load this." and the reason; 3 requests for a server error or dropped connection, 1 for 403 or 404 |
| Usage number | "0 requests" | The same as events |
| Alerts | "Loading…", 3 requests in 5 s, 10 in 20 s | The same as events |
| Save settings | "Saved." | "Not saved." and the reason |
| Delete a saved view | "Deleted." and the row removed | "Not deleted." and the reason |
| Delete, sandboxed iframe | Nothing: no dialog, no request | Its own dialog, then 1 DELETE |

## How to run it on your own app

Download the [whole sample](/writing/failure-sweeps/sample.zip), then run `npm install`, `npx playwright install chromium` and `npm run check`. It takes about two minutes, prints every cell as JSON and fails if the fixed client leaves any of the 20 cells untrue. `npm run serve` starts the page on port 4175: `/` is the naive client, `/?fixed` the fixed one, and `/host.html?fixed` puts it in a sandboxed iframe.

To point it at your own screen, replace the `TARGETS` list in `check.mjs` with your requests and the selector where each one's result appears. The totals from the run above:

```json
"tally": {
  "naive": { "untrue": 16, "still loading": 4 },
  "fixed": { "says it failed": 20 }
}
```
