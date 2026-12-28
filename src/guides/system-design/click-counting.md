---
title: "Design click counting"
description: "Count events in time windows: event time against arrival time, watermarks, late events and retries that count twice."
order: 19
checked: 2026-12-29
sources:
  - name: "Apache Flink: timely stream processing"
    url: https://nightlies.apache.org/flink/flink-docs-stable/docs/concepts/time/
  - name: "Apache Beam: programming guide"
    url: https://beam.apache.org/documentation/programming-guide/
  - name: "Apache Kafka: message delivery semantics"
    url: https://kafka.apache.org/44/design/design/
related:
  - backend/queues-and-delivery
  - backend/trustworthy-analytics-events
  - system-design/capacity-estimates
---

## In brief

Counting clicks per minute sounds like one line of SQL. The difficulty is that events arrive late, out of order and sometimes twice, and someone wants the number now and also wants it to be right.

Interviewers use it for ad reporting, analytics and billing. The signal is whether you say which time you count by and what happens to a late event.

## How it works

- **Two clocks.** Event time is when the click happened. Processing time is when your system saw it. A report by processing time moves clicks into the wrong minute whenever anything is slow.
- **Duplicates.** A queue that never loses messages can deliver one again, and clients retry. Each event needs an id, created once at the source.
- **Watermarks.** To publish a window you must decide it is finished. A watermark is the system's statement that event time has reached a point, usually the newest time seen minus an allowed delay.
- **Late events.** Anything that arrives for a finished window is either dropped, added as a correction, or kept for a later batch job that recomputes the truth.

Save this as `clicks.mjs`.

```js
// Count clicks in 10 second windows. `at` is when the click happened, `arrived` is when we got it.
const events = [
  { id: 'a', at: 1, arrived: 2 },
  { id: 'b', at: 8, arrived: 12 }, // slow network
  { id: 'c', at: 9, arrived: 9 },
  { id: 'd', at: 11, arrived: 12 },
  { id: 'd', at: 11, arrived: 13 }, // the client retried
  { id: 'e', at: 17, arrived: 17 },
  { id: 'f', at: 4, arrived: 26 }, // a phone that was offline
  { id: 'g', at: 21, arrived: 22 },
];

const windowOf = (seconds) => Math.floor(seconds / 10) * 10;
const count = (list, time) => list.reduce((m, e) => m.set(windowOf(e[time]), (m.get(windowOf(e[time])) ?? 0) + 1), new Map());
const show = (m) => [...m].sort((x, y) => x[0] - y[0]).map(([start, n]) => `${start}s=${n}`).join(' ');

function stream(list, allowedDelay) {
  const seen = new Set();
  const open = new Map();
  const closed = new Map();
  const late = [];
  let watermark = 0;
  for (const e of [...list].sort((x, y) => x.arrived - y.arrived)) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    const start = windowOf(e.at);
    if (start + 10 <= watermark) late.push(e.id);
    else open.set(start, (open.get(start) ?? 0) + 1);
    watermark = Math.max(watermark, e.at - allowedDelay);
    for (const [s, n] of open) {
      if (s + 10 <= watermark) {
        closed.set(s, n);
        open.delete(s);
      }
    }
  }
  return { closed, open, late };
}

console.log('by arrival time:  ', show(count(events, 'arrived')));
console.log('by click time:    ', show(count(events, 'at')));
const { closed, open, late } = stream(events, 5);
console.log('streaming, closed:', show(closed), '| open:', show(open), '| late:', late.join(' '));
```

It prints:

```text
by arrival time:   0s=2 10s=4 20s=2
by click time:     0s=4 10s=3 20s=1
streaming, closed: 0s=3 | open: 10s=2 20s=1 | late: f
```

Counting by arrival moves two clicks out of the first window. The streaming version publishes 3 for it, then meets the offline phone click and has to treat it as late, although the true count is 4.

## Where it breaks in production

- **Counting by arrival.** A mobile app that was offline sends an hour of clicks at once, and the graph shows a spike that did not happen.
- **Trusting the client clock.** A phone set to the wrong day creates windows in the future, and can push the watermark forward so that real events become late. Record the server time too, and limit how far a client time may differ.
- **A silent source.** If the watermark follows the newest event and no events arrive, the last windows never close.
- **Unbounded memory of ids.** Deduplication state grows with traffic. Keep ids for a bounded period and say what a duplicate after that does.
- **One hot key.** A single popular ad sends most events to one partition. Split its key and add the parts up afterwards.

## Trade-offs

| Approach | Gain | Cost |
|---|---|---|
| Count in the database on read | Always reflects all rows | Slow and expensive at volume |
| Stream with windows | Numbers within seconds | Late data needs a policy |
| Nightly batch over raw events | Complete and repeatable | A day late |
| Stream now, batch to correct | Fast and eventually right | Two paths that must agree |

A larger allowed delay catches more late events and publishes every window later. Billing usually wants the raw events kept, so that any number can be recomputed and explained.

## Interview questions

### Which timestamp do you aggregate by, and why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Event time for anything that describes what users did, with the server receive time stored beside it. Processing time is fine for watching the pipeline itself.

**Follow-ups**

- What do you do when the client time is absurd?
- How does the choice change a daily total at midnight?

**Red flags**

- Uses the insert time without noticing.
- Has no view on clock skew.

</details>

### A window has been published and an event for it arrives. What happens? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on what the number is for. A dashboard can drop it and count the drops. Billing cannot: I emit a correction or recompute from raw events, and the consumer of the number must expect updates.

**Follow-ups**

- How do you choose the allowed delay?
- How does a consumer apply a correction safely?

**Red flags**

- Says late events do not happen.
- Silently adds to a number that was already invoiced.

</details>

### Advertisers dispute last month's bill. What in your design answers them? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The raw events, kept unchanged with their ids and both times, a versioned aggregation job, and a recompute that gives the same answer twice. Published totals carry the job version. Filtering of bots and duplicates is recorded as separate, reversible steps with counts.

**Follow-ups**

- How long do you keep raw events, and what personal data is in them?
- How do you prove the recompute is deterministic?

**Red flags**

- Only the aggregated counters are stored.
- Edits totals by hand.

</details>

## Practise

**Exercise.** In the sample, change the allowed delay from 5 to 20 and say what closes and what is late before you run it.

**Expected result.** Nothing closes and nothing is late. The first window stays open holding 4, including the click from the offline phone. More of the truth is included and none of it is published yet.
