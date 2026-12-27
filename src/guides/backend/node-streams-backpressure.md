---
title: Streams and backpressure
description: Moving more data than fits in memory, why write() returns false, what pipeline does for you and how a slow client fills a server.
order: 7
checked: 2026-12-27
sources:
  - name: "Node.js 24: Stream API"
    url: https://nodejs.org/docs/latest-v24.x/api/stream.html
  - name: "Node.js 24: HTTP API"
    url: https://nodejs.org/docs/latest-v24.x/api/http.html
related:
  - backend/node-event-loop
  - backend/node-graceful-shutdown
---

## In brief

A stream moves data in pieces so that a large file or a long response does not have to sit in memory. Backpressure is the signal that the receiving side is behind. If the sender ignores it, the data piles up in your process instead.

## How it works

Each stream has a buffer and a `highWaterMark`. When you write to a stream and the buffer has reached that mark, `write()` returns `false`. The data is still accepted: the return value is a request to stop until the `drain` event. The mark is a threshold, not a limit, so nothing stops a writer that carries on.

Save this as `buffer.mjs`:

```js
import { Writable } from 'node:stream';
import { once } from 'node:events';

const slow = () => new Writable({ highWaterMark: 64 * 1024, write: (chunk, _enc, done) => setTimeout(done, 1) });
const chunk = Buffer.alloc(16 * 1024);

async function send(wait) {
  const sink = slow();
  let peak = 0;
  for (let i = 0; i < 500; i++) {
    const ok = sink.write(chunk);
    peak = Math.max(peak, sink.writableLength);
    if (!ok && wait) await once(sink, 'drain');
  }
  sink.end();
  await once(sink, 'finish');
  console.log(wait ? 'waits for drain ' : 'ignores write() ', '| most bytes held:', peak);
}

await send(false);
await send(true);
```

```text
ignores write()  | most bytes held: 8192000
waits for drain  | most bytes held: 65536
```

The same 8 MB went through both times. One version held all of it at once.

**`pipeline`** connects streams, applies backpressure along the chain and, when any part fails, destroys all of them. Save this as `pipe.mjs`:

```js
import { pipeline } from 'node:stream/promises';
import { Readable, Transform, Writable } from 'node:stream';

async function* rows() { for (let i = 1; i <= 1000; i++) yield `${i}\n`; }
const source = Readable.from(rows());
const check = new Transform({
  transform(line, _enc, done) { done(String(line) === '3\n' ? new Error('bad row 3') : null, line); },
});
const sink = new Writable({ write: (c, e, done) => done() });

try {
  await pipeline(source, check, sink);
} catch (error) {
  console.log('failed:', error.message, '| all destroyed:', source.destroyed, check.destroyed, sink.destroyed);
}
```

It prints `failed: bad row 3 | all destroyed: true true true`. With `source.pipe(check).pipe(sink)` an error is not passed along, and you are left to close the other streams yourself.

An HTTP request is a readable stream and a response is a writable one, so both rules apply to every server.

## Where it breaks in production

### A slow client fills the server

You stream a large export to a phone on a weak connection and write every row as fast as the database gives it. The socket cannot keep up, so the rows wait in memory. A few such downloads can end the process. Wait for `drain`, or use `pipeline`. If you wait yourself, know that `drain` never fires once the client has gone: end the wait when the response closes, with `once(res, 'drain', { signal })` and a signal you abort on `close`.

### The whole body in one string

Reading an upload with `for await` and adding to a string works until someone sends a gigabyte. Count bytes as they arrive and stop at a limit.

### The error nobody handled

A stream that emits `error` with no listener throws. A client that disconnects halfway is normal traffic, not an exception worth crashing on. `pipeline` gives you one place to handle it.

### Work that continues after the reader left

When the client goes away, stop the query and any upstream call. `pipeline` destroys the streams when the response closes early. Abort the query and the upstream calls too, with an `AbortSignal` that you trigger on that close, or you pay for output that nobody receives. With a model that bills by output, that is money.

## Trade-offs

| Approach | Good at | Watch for |
|---|---|---|
| Buffer the whole thing | Small payloads, simple code, one place to fail | Memory grows with payload and concurrency |
| Stream with `pipeline` | Large or unbounded data, early first byte | An error destroys the response, even before the first byte, so check for failures before you start if you need to send a 500 |
| Write in a loop and await `drain` | Generating data in code | Easy to forget the `await` |
| Hand off to object storage | Very large files | A second system, signed links and expiry |

## Interview questions

### What does it mean when write returns false? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The internal buffer has reached its high water mark. The chunk was still taken. The writer should wait for `drain` before writing more, or memory grows.

**Follow-ups**

- What does `pipeline` do about it?
- What is different in object mode?

**Red flags**

- "The write failed, so retry it." That writes the data twice.

</details>

### Export ten million rows as CSV from an endpoint. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read in batches or with a database cursor, turn rows into lines in a transform, and pipe into the response so the database is read only as fast as the client reads. Set a time limit, handle disconnects, and decide how the client learns that a half-finished file is incomplete, since the status is already sent. For very large or repeated exports, make it a background job and give a download link.

**Follow-ups**

- A cursor holds a transaction open. What does that cost?
- How do you resume a failed download?

**Red flags**

- Loading all rows into an array first.

</details>

### A service's memory climbs only when one large customer downloads reports. Why? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Likely a writer that ignores backpressure, so memory tracks the gap between how fast rows are produced and how fast that customer reads. Confirm by watching `writableLength` or heap during a throttled download. Fix the writer, then add a limit on concurrent exports so one customer cannot take the process.

**Follow-ups**

- How would a test catch this before release?

**Red flags**

- Raising the memory limit as the fix.

</details>

## Practise

**Exercise.** Write an endpoint that streams 50 MB of generated lines. Download it with `curl --limit-rate 100k` and log `process.memoryUsage()` every second. First write in a loop that ignores what `write()` returns, pausing with `await setTimeout(1)` from `node:timers/promises` every 1,000 lines so the logger can run. Then use `pipeline` with `Readable.from`.

**Expected result.** The loop version's memory climbs toward the size of the response. The `pipeline` version stays roughly flat for as long as the slow download runs.
