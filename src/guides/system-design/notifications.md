---
title: Design a notification service
description: "Deciding whether to send at all, quiet hours and limits, stale messages and the addresses that stop working."
order: 6
checked: 2026-12-27
sources:
  - name: "RFC 8030: Generic event delivery using HTTP push"
    url: https://www.rfc-editor.org/rfc/rfc8030.html
  - name: "Firebase: Set the lifespan of a message"
    url: https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan
related:
  - backend/queues-and-delivery
  - backend/idempotency-keys
  - system-design/rate-limiter
---

## In brief

Many parts of a product want to tell people things. A service in the middle decides who, what, when and by which channel, so that people get what matters once and are not buried.

## How it works

A producer records an event. The service finds who should know, applies their preferences, renders the text for each channel and hands it to a provider: push, email or SMS. Each step is a queue, because providers are slow and fail.

The decision is the part worth testing. Save this as `decide.mjs`:

```js
const quiet = (hour, { from, to }) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

export function decide(event, { prefs, seen, sentThisHour, hour }) {
  if (seen.has(event.key)) return 'drop: already sent';
  const urgent = event.kind === 'security';
  if (!urgent) {
    if (!prefs.wants.includes(event.kind)) return 'drop: switched off';
    if (quiet(hour, prefs.quiet)) return 'hold: quiet hours';
    if (sentThisHour >= 3) return 'hold: too many this hour';
  }
  seen.add(event.key);
  return 'send';
}
```

Save this as `decide-check.mjs`:

```js
import { decide } from './decide.mjs';

const state = { prefs: { wants: ['reply'], quiet: { from: 22, to: 7 } }, seen: new Set(), sentThisHour: 0, hour: 12 };
const cases = [
  [{ key: 'reply-1', kind: 'reply' }],
  [{ key: 'reply-1', kind: 'reply' }],
  [{ key: 'ad-1', kind: 'offer' }],
  [{ key: 'reply-2', kind: 'reply' }, { hour: 23 }],
  [{ key: 'reply-3', kind: 'reply' }, { sentThisHour: 3 }],
  [{ key: 'login-1', kind: 'security' }, { hour: 3, sentThisHour: 9 }],
];
for (const [event, change] of cases) console.log(event.key, decide(event, { ...state, ...change }));
```

It prints:

```text
reply-1 send
reply-1 drop: already sent
ad-1 drop: switched off
reply-2 hold: quiet hours
reply-3 hold: too many this hour
login-1 send
```

The hour is the person's local hour, so store their time zone. A held message needs somewhere to wait and a rule for what to do later: send, merge into a summary or drop.

Messages go stale. Web push requires a `TTL` header saying how long the push service should keep a message, and Firebase lets you set a lifespan of up to four weeks.

## Where it breaks in production

### The same thing is sent three times

A producer retries and a worker repeats. Give each event a key that names the fact, such as the order and its new state, and check it where the message is sent.

### Dead addresses

Devices are wiped and subscriptions expire. A web push service answers 404 for an expired subscription. Delete it and stop sending.

### A bug notifies everyone

One wrong query reaches the whole user base. Require a preview of the count, send in growing batches and have a way to stop.

### The provider is down

Queue and retry with limits, and drop what is no longer true by the time it could arrive.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| One central service | One place for preferences and limits | Everyone depends on it |
| Each team sends its own | Independence | Duplicates and no overall limit |
| Instant send | Timely | Noise |
| Digests | Calm | Delay, and a job to build them |

## Interview questions

### How do you avoid sending twice? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A key that identifies the event, recorded when the send is accepted, checked before sending. A retry with the same key does nothing.

**Follow-ups**

- What if the provider accepted it and the reply was lost?

**Red flags**

- Hoping the queue delivers once.

</details>

### Marketing and password resets share your queue. What goes wrong? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A large campaign delays the reset for hours. Separate queues or priorities, with their own limits and alerts, so urgent messages never wait behind bulk ones.

**Follow-ups**

- What else should be separate?

**Red flags**

- One queue and more workers.

</details>

### A message must reach the person. How sure can you be? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A provider accepting it is not proof that anyone saw it. Ask for an action in the product, wait for it, try another channel after a time and keep a record. Say which parts you cannot observe.

**Follow-ups**

- What do you tell the compliance team?

**Red flags**

- ‘It returned 200.’

</details>

## Practise

**Exercise.** Add a queue of held messages and a `release(hour)` that sends those whose quiet hours have ended, merging several replies into one.

**Expected result.** Two replies held at 23:00 are sent at 07:00 as one message naming both.
