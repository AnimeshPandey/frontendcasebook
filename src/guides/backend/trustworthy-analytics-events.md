---
title: Analytics events you can trust
description: "Receiving events from browsers: retries that count twice, clocks that are wrong, unload handlers that never run and fields anyone can send."
order: 14
checked: 2026-12-27
sources:
  - name: "MDN: Navigator.sendBeacon"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon
  - name: "MDN: Request.keepalive"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Request/keepalive
  - name: "MDN: visibilitychange event"
    url: https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event
  - name: "OWASP: Input validation cheat sheet"
    url: https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html
related:
  - backend/idempotency-keys
  - backend/webhooks-and-outbox
  - backend/api-design
---

## In brief

Every number on a dashboard passed through an endpoint that anyone can call, from browsers that close without warning. Decisions follow those numbers, so the pipeline has to survive duplicates, wrong clocks, lost sends and junk.

## How it works

The page collects events and sends them in small batches. Send when the page becomes hidden: switching tabs or apps and closing all fire `visibilitychange`, and it is the last moment you can rely on. `navigator.sendBeacon` and `fetch` with `keepalive` let the request outlive the page. A beacon returning `true` means the browser queued the data, not that your server has it, and queued data is limited to 64 KiB.

Because a send can be repeated, give each event an id when it happens and count an id once. Because a device clock can be wrong, send the time of the event and the time of sending from that same clock. The server works out how old the event is and subtracts that from its own time.

Save this as `ingest.mjs`:

```js
// Accept a batch from a browser: known names only, one count per id, server time.
const NAMES = new Set(['page_view', 'add_to_cart']);
const DAY = 24 * 60 * 60 * 1000;
const validId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 64;

export function ingest(batch, { seen, receivedAt }) {
  const accepted = [];
  const rejected = [];
  // refuse a batch that is too big as a whole, so nothing is dropped without the client knowing
  if (!Array.isArray(batch?.events) || batch.events.length > 100) return { accepted, rejected: ['send 1 to 100 events'] };
  for (const event of batch.events) {
    const timed = Number.isFinite(batch.sentAt) && Number.isFinite(event?.at);
    const age = batch.sentAt - event?.at; // two readings of the same clock
    if (!validId(event?.id) || !NAMES.has(event.name)) rejected.push('unknown event');
    else if (!timed || age < 0 || age > DAY) rejected.push('bad time');
    else if (seen.has(event.id)) rejected.push('duplicate');
    else {
      seen.add(event.id);
      accepted.push({ id: event.id, name: event.name, at: receivedAt - age });
    }
  }
  return { accepted, rejected };
}
```

Save this as `ingest-check.mjs`:

```js
import { ingest } from './ingest.mjs';

const seen = new Set();
const receivedAt = Date.parse('2026-12-27T12:00:00Z');
const wrongClock = Date.parse('2031-01-01T00:00:00Z'); // the device thinks it is 2031
const batch = {
  sentAt: wrongClock,
  events: [
    { id: 'a1', name: 'page_view', at: wrongClock - 5000 },
    { id: 'a2', name: 'add_to_cart', at: wrongClock - 1000, price: 0 },
    { id: 'a3', name: 'purchase', at: wrongClock },
  ],
};
for (const attempt of [1, 2]) {
  const { accepted, rejected } = ingest(batch, { seen, receivedAt });
  console.log(attempt, accepted.map((e) => `${e.name} ${new Date(e.at).toISOString()}`), rejected);
}
```

It prints:

```text
1 [
  'page_view 2026-12-27T11:59:55.000Z',
  'add_to_cart 2026-12-27T11:59:59.000Z'
] [ 'unknown event' ]
2 [] [ 'duplicate', 'duplicate', 'unknown event' ]
```

The price the client sent is dropped, because the server copies only the fields it expects. `purchase` is not on the browser list at all: money events should come from the system that took the money.

The set in memory is for the example. In production keep ids in a shared store with an expiry, and save the id and the event in one transaction, so a failed write is not later treated as a duplicate. Deduplicating by id in the warehouse also works.

When a batch must be confirmed, send it with `fetch` and `keepalive`, which lets you read the response and has the same 64 KiB limit. A beacon gives no answer. Set `sentAt` again on every attempt.

## Where it breaks in production

### Events vanish at the end of a visit

Code that waits for `unload` often never runs on phones. Send on `visibilitychange`, and send small batches during the visit too.

### A retry doubles revenue

A network error does not say whether the server got the data. Without an id, sending again counts twice.

### Anyone can post anything

The endpoint is public. Limit body size before parsing and limit the rate, allow known names, cap string lengths, drop unknown fields and keep bot traffic apart. Never let an event from a browser grant anything.

### Some browsers block it

Content blockers stop some analytics requests, and the people who block are not a random group. Counts are too low and skewed. Compare with server logs before trusting a drop or a rise.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Send each event at once | Fresh and simple | Many requests and more battery |
| Batch and send when hidden | Fewer requests | The last batch can be lost |
| Client events | See what the person did | Untrusted and incomplete |
| Server events | Trusted and complete | Blind to what never reached the server |

## Interview questions

### Why send when the page is hidden instead of on unload? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A hidden page is the last state you can rely on seeing. Phones can end a background page without firing unload. Use a beacon or a keepalive fetch so the request is not cancelled.

**Follow-ups**

- Does `true` from `sendBeacon` mean delivery?

**Red flags**

- A synchronous request during unload.

</details>

### Orders on the dashboard are higher than orders in the database. Why might that be? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Retries without ids, a thank you page reloaded, two tags firing, bots or test traffic. Join on order id, count distinct and move the purchase event to the server.

**Follow-ups**

- And if the dashboard is lower?

**Red flags**

- Multiplying by a correction factor.

</details>

### Design event collection for a product whose billing depends on usage. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Meter on the server where the work happens, with an id per unit of work, written with the work itself through an outbox. Deduplicate downstream, reconcile totals on a schedule, keep raw events and make corrections as new records. Browser events inform the product and never the invoice.

**Follow-ups**

- A queue is down for an hour. What is billed?

**Red flags**

- Billing from browser events.

</details>

## Practise

**Exercise.** Write the browser side: a queue that sends when it holds 20 events or the page becomes hidden, and keeps a batch until the server confirms it.

**Expected result.** With `fetch` faked to fail once, every event arrives and each id is accepted exactly once by `ingest`.
