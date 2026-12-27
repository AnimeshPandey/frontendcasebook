---
title: Design a chat service
description: "Connections, ordering, delivery and catching up after a reconnect, with the client logic that keeps a conversation whole."
order: 3
checked: 2026-12-27
sources:
  - name: "Slack engineering: Real-time messaging"
    url: https://slack.engineering/real-time-messaging/
  - name: "Discord engineering: How Discord stores trillions of messages"
    url: https://discord.com/blog/how-discord-stores-trillions-of-messages
  - name: "RFC 6455: The WebSocket protocol"
    url: https://www.rfc-editor.org/rfc/rfc6455.html
related:
  - ai/streaming-through-your-server
  - backend/queues-and-delivery
  - system-design/capacity-estimates
---

## In brief

People send short messages to a group and expect each one once, in order, on every device, including after a tunnel. The hard parts are holding many open connections, agreeing an order and filling gaps.

## How it works

Devices keep a WebSocket open to a gateway server, which knows what each connection listens to. A message is sent to the server, stored, given a number in its conversation and pushed to the gateways that have listeners. Slack describes the delivery side: gateway servers hold users' subscriptions, and channel servers, chosen by consistent hashing, fan messages out.

The push is a shortcut. The stored history is the truth. A device that reconnects asks for everything after the last number it has.

Save this as `timeline.mjs`:

```js
// Shows messages in number order, asking for any that are missing.
export function createTimeline(fetchRange) {
  const shown = [];
  const waiting = new Map();
  let next = 1;
  return {
    async receive(message) {
      if (message.seq < next) return; // already shown
      waiting.set(message.seq, message);
      if (!waiting.has(next)) {
        for (const m of await fetchRange(next, message.seq - 1)) waiting.set(m.seq, m);
      }
      while (waiting.has(next)) {
        shown.push(waiting.get(next).text);
        waiting.delete(next++);
      }
    },
    get shown() { return shown.join(' '); },
  };
}
```

Save this as `timeline-check.mjs`:

```js
import { createTimeline } from './timeline.mjs';

const history = ['one', 'two', 'three', 'four', 'five'].map((text, i) => ({ seq: i + 1, text }));
const asked = [];
const timeline = createTimeline(async (from, to) => {
  asked.push(`${from} to ${to}`);
  return history.slice(from - 1, to);
});
// 2 and 4 are lost on the way, 2 turns up late and 3 is sent twice
for (const seq of [1, 3, 2, 5, 3]) await timeline.receive(history[seq - 1]);
console.log(timeline.shown);
console.log('asked for', asked.join(' and '));
```

It prints:

```text
one two three four five
asked for 2 to 2 and 4 to 4
```

A gap is only noticed when a later message arrives, so the client also asks for new messages when it reconnects or comes back to the foreground.

An edit or a deletion is a change of its own and gets a new number. Never leave a number empty, or a timeline like this one waits for it for ever.

For storage, messages are usually partitioned by conversation and ordered by an id that sorts by time. Discord partitions by channel and a time window, and describes how one very busy partition slowed the database for others.

## Where it breaks in production

### Everyone reconnects at once

A gateway restarts and its clients return together. Add random delay to reconnection, and make catching up cheap.

### One huge group

A message to a very large group becomes a great many pushes and reads. Treat large groups differently, for example by pushing only to people who have them open.

### The same message is sent twice

The send succeeds and the reply is lost, so the client retries. Give each message an id made by the client and store it once.

### Order from clocks

Device clocks are wrong. Let the server number messages within a conversation.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Push over WebSocket | Fast delivery | Stateful servers to scale and drain |
| Polling | Simple | Delay and wasted requests |
| Number per conversation | Easy gap detection | One place must hand out numbers |
| Time based ids | No coordination | No way to see that one is missing |

## Interview questions

### Why not just poll? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Polling is fine when a few seconds of delay is acceptable. For live chat it either wastes many requests or is slow, so keep a connection open and push.

**Follow-ups**

- When would server sent events be enough?

**Red flags**

- WebSocket because it is modern.

</details>

### A user's phone was offline for a day. What happens when it returns? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It connects, then asks for changes after the last number it holds, in pages, newest conversations first. Unread counts come from the server. Edits and deletions are changes too.

**Follow-ups**

- What if it missed ten thousand messages?

**Red flags**

- Relying on the socket to have queued everything.

</details>

### Where does ordering come from across many servers? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Order only needs to hold within a conversation, so route each conversation to one owner that numbers its messages, and handle that owner failing without reusing numbers. Across conversations, do not promise an order.

**Follow-ups**

- How do you move a busy conversation to another owner?

**Red flags**

- One global counter for the whole product.

</details>

## Practise

**Exercise.** Let `createTimeline` start from a saved number, and fetch a large gap in pages of 100.

**Expected result.** A client that has seen 500 never asks for earlier messages, and a gap of 250 is fetched in three calls.
