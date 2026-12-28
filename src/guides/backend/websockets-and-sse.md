---
title: "WebSockets and SSE from the server"
description: "Choosing a push channel, finding dead connections, slow readers, and resuming without gaps."
order: 30
checked: 2026-12-28
sources:
  - name: "RFC 6455: The WebSocket protocol"
    url: https://www.rfc-editor.org/rfc/rfc6455.html
  - name: "HTML Standard: server-sent events"
    url: https://html.spec.whatwg.org/multipage/server-sent-events.html
  - name: "Node.js: http, response.write"
    url: https://nodejs.org/api/http.html
  - name: "MDN: EventSource"
    url: https://developer.mozilla.org/en-US/docs/Web/API/EventSource
related:
  - backend/node-streams-backpressure
  - backend/node-graceful-shutdown
  - system-design/chat-messaging
---

## In brief

Both let a server send without being asked. **Server-sent events** (SSE) are one long HTTP response that carries text events, server to browser only, and the browser reconnects by itself after a dropped connection. A **WebSocket** starts as an HTTP request and then carries messages both ways, and reconnecting is your job.

If the client mostly listens (notifications, progress, a model's answer), start with SSE. If both sides talk often (a shared editor, a game), use a WebSocket. Either way the server now holds state per connection, which changes how you deploy and scale it.

## How it works

An SSE event is a few lines of text ending with a blank line. An `id:` line sets the last event id, which the browser sends back as the `Last-Event-ID` header when it reconnects. A line that starts with `:` is a comment, useful as a heartbeat. The server stops the reconnecting with a `204`.

The browser also gives up for good on any status other than 200. After a `503` during a deploy, or a `401` when a token expires, your code must open a new `EventSource`. A new one does not send the old last id, so pass it yourself.

A WebSocket has ping and pong frames. A ping can keep a quiet connection open, or check that the other end still answers. The browser answers pings by itself, and its JavaScript API cannot send one, so a browser client that needs to detect a dead server sends its own message.

Whatever the channel, the server needs a short log of recent events, so that a reader who returns can be sent what it missed. When the log no longer reaches back far enough, say so and send the whole state.

Save this as `channel.mjs`.

```js
// One topic with a replay log, and readers that may be slow.
export function createChannel({ keep = 3, maxQueued = 2 } = {}) {
  const log = [];
  const readers = new Set();
  let lastId = 0;

  function deliver(reader, event) {
    if (reader.queue.length >= maxQueued) {
      readers.delete(reader);
      reader.queue.length = 0;
      reader.dropped = true; // it reconnects and asks from its last id
      return;
    }
    reader.queue.push(event);
  }

  return {
    publish(data) {
      const event = { id: ++lastId, data };
      log.push(event);
      if (log.length > keep) log.shift();
      for (const reader of readers) deliver(reader, event);
    },
    connect(afterId = lastId) {
      const reader = { replay: [], queue: [], dropped: false, reset: false };
      const oldest = lastId - log.length + 1;
      const known = Number.isInteger(afterId) && afterId >= oldest - 1 && afterId <= lastId;
      if (!known) reader.reset = true; // send a full snapshot instead
      else reader.replay = log.filter((event) => event.id > afterId); // sent first
      readers.add(reader);
      return reader;
    },
    count: () => readers.size,
  };
}

export const toSse = ({ id, data }) => `id: ${id}\ndata: ${JSON.stringify(data)}\n\n`;

const channel = createChannel();
const fast = channel.connect();
const slow = channel.connect();
for (const price of [101, 102, 103]) {
  channel.publish({ price });
  fast.queue.shift(); // the fast reader keeps up
}
console.log("slow dropped", slow.dropped, "readers left", channel.count());

const back = channel.connect(1);
console.log("resumed with ids", back.replay.map((event) => event.id).join(","));

channel.publish({ price: 104 });
channel.publish({ price: 105 });
console.log("too old, reset", channel.connect(1).reset);
console.log("unknown id, reset", channel.connect(99).reset);
console.log("unreadable id, reset", channel.connect(Number("abc")).reset);
process.stdout.write(toSse({ id: 5, data: { price: 105 } }));
```

It prints:

```text
slow dropped true readers left 1
resumed with ids 2,3
too old, reset true
unknown id, reset true
unreadable id, reset true
id: 5
data: {"price":105}

```

Replayed events wait in their own list, so the live limit does not count them. Send them first, with the same care as any large response. In this model ids start again when the process restarts, so an old id can look current. Put a value that changes on each start into the event id, and reset when it differs.

## Where it breaks in production

- **A slow reader fills your memory.** `response.write` returns `false` when data is queued in your process instead of sent. Code that ignores it keeps queueing. Set a limit, and drop or slow the reader.
- **Silent dead connections.** A phone leaves the network and nothing tells the server. Send a heartbeat and close connections that stop answering.
- **A proxy cuts quiet streams.** The HTML standard suggests a comment line about every 15 seconds.
- **Six tabs and the site hangs.** Without HTTP/2, a browser allows six connections to one origin, and each SSE stream holds one.
- **A deploy drops everyone at once.** They all reconnect in the same second. Close connections gradually, and make clients wait a random time before retrying.
- **Messages cross servers.** The publisher is on one instance and the reader on another. You need a broker between instances, and the replay log has to live there too.
- **The token expires mid stream.** The handshake was checked once. Decide when to check again and how to close.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| SSE | Plain HTTP, automatic reconnect with the last id | Text only, one direction |
| WebSocket | Both directions, binary | Your own reconnect, resume and heartbeat |
| Polling | No held connections, works everywhere | Delay, and many empty requests |
| Drop a slow reader | Memory stays bounded | That reader reconnects and replays |
| Merge updates for a slow reader | No reconnect | Only right when the latest value replaces the old one |

## Interview questions

### When would you choose SSE over a WebSocket? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When only the server needs to push: notifications, progress, a streamed answer. It is ordinary HTTP, the browser reconnects and sends the last id, and the client writes to the server with ordinary requests.

**Follow-ups**
- What limit do you hit with many tabs on HTTP/1.1?

**Red flags**
- Choosing a WebSocket only because the feature is "real time".

</details>

### A client reconnects after a minute. How does it get what it missed? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Events have ids that increase. The client sends the last one it applied, and the server replays what came after from a bounded log. If the log no longer goes back that far, the server says so and sends a snapshot. The client ignores ids it has already applied.

**Follow-ups**
- Where does the log live with ten servers?
- What if ids come from two publishers?

**Red flags**
- Assuming the connection never drops.
- Resuming by wall clock time.

</details>

### Memory on the push servers grows until they restart. What do you check? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Bytes queued per connection, and whether closed connections are removed from every list and timer. Slow or dead readers with no write limit are the usual cause, followed by listeners that are never removed. I add a per connection limit, a heartbeat timeout and a metric for both.

**Follow-ups**
- How do you prove which one it is?
- What does the dropped client see?

**Red flags**
- A larger instance as the only fix.

</details>

### Design push delivery for a million connected clients. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask for message rate, fan out per message, and how late is acceptable. Connection servers hold sockets and little else. A broker routes by topic to the servers that have a subscriber. History lives in a store that supports reading after an id, so any server can resume any client. Deploys drain gradually, and clients back off with random delay. I would measure memory per idle connection before choosing instance sizes rather than assume it.

**Follow-ups**
- One topic has most of the readers. What changes?
- What do you guarantee about order?

**Red flags**
- Sticky sessions as the whole resume story.
- Promising exactly once delivery.

</details>

## Practise

**Exercise.** Add a `latestOnly` option to `createChannel`: when a reader's queue is full, replace the last queued event with the new one instead of dropping the reader.

**Expected result.** With the option on, the slow reader is not dropped, its queue holds ids 1 and 3, and `count()` stays 2. With it off, the output above is unchanged.
