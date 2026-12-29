---
title: Streaming a model reply through your server
description: "Relaying tokens to the browser over server-sent events: cancelling when the reader leaves, errors after a 200 and buffering on the way."
order: 10
exercise: streaming-through-your-server
checked: 2026-12-27
sources:
  - name: "HTML Standard: Server-sent events"
    url: https://html.spec.whatwg.org/multipage/server-sent-events.html
  - name: "Claude docs: Streaming messages"
    url: https://platform.claude.com/docs/en/build-with-claude/streaming
  - name: "nginx: proxy module (buffering)"
    url: https://nginx.org/en/docs/http/ngx_http_proxy_module.html
  - name: "Node.js 24: HTTP"
    url: https://nodejs.org/docs/latest-v24.x/api/http.html
related:
  - backend/node-streams-backpressure
  - ai/latency-and-cost
  - ai/prompt-injection
---

## In brief

The browser should not hold your model key, so the reply passes through your server. Your server reads the model stream and writes its own to the browser. The work is in the cases where one side stops: the reader leaves, the model fails halfway or something in between holds the bytes back.

## How it works

Server-sent events are a text response of type `text/event-stream`. Each event is a few `field: value` lines followed by a blank line. Send your own small event types to the browser, not the provider's, so you can change provider without changing the page.

Save this as `relay.mjs`. The `model` function stands for a model API.

```js
import http from 'node:http';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

// Stands for a model API: yields text a piece at a time and stops when told to.
export async function* model(prompt, { signal }) {
  for (const word of ['Refunds', ' take', ' five', ' days.']) {
    await sleep(50, undefined, { signal });
    if (prompt === 'break' && word === ' five') throw new Error('upstream overloaded');
    yield word;
  }
}

const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

export function createRelay(source = model, log = () => {}) {
  return http.createServer(async (req, res) => {
    let prompt;
    try {
      prompt = new URL(req.url, 'http://x').searchParams.get('q') ?? '';
    } catch {
      return res.writeHead(400).end(); // a request for // must not stop the server
    }
    const stop = new AbortController();
    res.on('close', () => stop.abort()); // fires when the reader leaves, and after end()
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    res.flushHeaders();
    let sent = 0;
    try {
      for await (const text of source(prompt, { signal: stop.signal })) {
        sent += 1;
        // a slow reader: wait for room instead of piling text up in memory
        if (!res.write(frame('delta', { text }))) await once(res, 'drain', { signal: stop.signal });
      }
      if (stop.signal.aborted) return log(`reader left after ${sent}`); // some sources just end
      res.end(frame('done', {}));
      log(`done after ${sent}`);
    } catch (error) {
      if (stop.signal.aborted) return log(`reader left after ${sent}`);
      res.end(frame('failed', { message: 'The answer stopped early. Try again.' }));
      log(`failed after ${sent}: ${error.message}`);
    }
  });
}
```

Save this as `relay-check.mjs`:

```js
import { createRelay, model } from './relay.mjs';

const server = createRelay(model, (line) => console.log('server:', line)).listen(0);
const url = `http://127.0.0.1:${server.address().port}`;

for (const q of ['ok', 'break']) {
  const res = await fetch(`${url}/?q=${q}`);
  console.log(q, res.status, (await res.text()).trim().split('\n\n').map((f) => f.split('\n')[0].slice(7)).join(' '));
}

const stop = new AbortController();
const res = await fetch(`${url}/?q=ok`, { signal: stop.signal });
await res.body.getReader().read(); // take the first piece, then close the page
stop.abort();
setTimeout(() => server.close(), 300);
```

It prints:

```text
server: done after 4
ok 200 delta delta delta delta done
server: failed after 2: upstream overloaded
break 200 delta delta failed
server: reader left after 1
```

The second case is the one people miss. The status was already 200 when the model failed, so the failure has to be an event, and the page has to treat a stream that ends without `done` or `failed` as broken. Real model APIs do the same: Claude can send an `error` event inside a stream.

The third case is money. Closing the response aborts the signal, and the model call stops. Pass that signal to your provider client too. A real relay also reads why the model stopped and sends `done` only for a normal finish, not for a length limit or a cut connection.

The sample takes the prompt in the address to stay short. A real route that costs money checks who is asking first and takes the prompt in a POST body, which keeps it out of access logs.

## Where it breaks in production

### The browser asks again

`EventSource` reconnects by itself when a stream closes or the network drops. Call `close()` on `done`, on `failed` and on `error`, or the browser asks again and you pay again. The HTML standard says a 204 response tells the client to stop. `EventSource` also sends only GET without custom headers, so many apps read the stream with `fetch` instead. A chunk from `fetch` can end inside a line or inside a character, so decode in streaming mode and act only on whole events.

### Nothing arrives, then everything

A proxy that buffers responses turns a stream into one late reply. In nginx, turn buffering off for this route or send `X-Accel-Buffering: no`. Compression middleware can do the same. Test through the whole path, not only on your laptop.

### An idle connection is cut

A model can think for a long time before the first token, and a load balancer closes quiet connections. Send a comment line, which starts with `:`, every 15 seconds or so.

### Errors before the stream

Check the session, the rate limit and the input before you send headers. After that you can no longer answer 401 or 429.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Stream | Words appear early | Errors and retries are harder |
| Wait for the whole reply | One status code, easy to retry and validate | A long blank wait |
| `EventSource` | Reconnect built in | GET only, and reconnect can repeat work |
| `fetch` with a reader | Any method and headers | You parse the frames and reconnect yourself |
| Keep generating after the reader leaves | The answer is there on return | You pay even if nobody comes back |

## Interview questions

### Why not call the model from the browser? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The key would be readable by anyone who opens the page. A server also lets you check who is asking, limit use and log it.

**Follow-ups**

- What about a short lived token?

**Red flags**

- Hiding the key in an environment variable that the build puts into the bundle.

</details>

### The model fails halfway through an answer. What does the user see? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An explicit failed event, the partial text marked as incomplete and a way to try again. The status cannot change. Do not append a retry to the half answer without saying so.

**Follow-ups**

- How does the page know the stream was cut without any event?

**Red flags**

- ‘We return a 500.’

</details>

### Design streaming so a refresh does not lose a long answer. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Run generation separately from the connection: a job writes events with increasing ids to a store, the reply endpoint replays from the last id the client saw and then follows. Decide how long to keep them, who may read them, how cancel works and what happens with two tabs.

**Follow-ups**

- What changes with 50,000 open streams?

**Red flags**

- Relying on the browser to reconnect to the same server process.

</details>

## Practise

**Exercise.** Send a `: ping` comment every 200 ms while the model is quiet, with 500 ms between its words. Clear the timer on every way out, including the reader leaving.

**Expected result.** A two word answer carries about four pings, the text is unchanged, and no interval is left running after a client aborts. Count your timers to prove it.

### Write it in the page

**Read the stream yourself.** `EventSource` cannot send a POST, so many apps parse server-sent events by hand. Write `parseEvents(chunks)`. The chunks are the text as it arrived, split anywhere. Return `{ event, data }` for each finished event. A blank line finishes one, the name is `message` unless an `event:` line says otherwise, several `data:` lines are joined with a newline, one space after the colon is dropped, lines starting with `:` are comments and an event with no `data:` line is not delivered, though an empty one still counts. Lines end with `\n` or `\r\n`.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function parseEvents(chunks) {
  const events = [];
  let event = '';
  let data = [];
  let rest = '';
  for (const chunk of chunks) {
    const lines = (rest + chunk).split('\n');
    // The last piece may be half a line. Keep it for the next chunk.
    rest = lines.pop();
    for (let line of lines) {
      if (line.endsWith('\r')) line = line.slice(0, -1);
      if (line === '') {
        if (data.length) events.push({ event: event || 'message', data: data.join('\n') });
        event = '';
        data = [];
        continue;
      }
      const colon = line.indexOf(':');
      if (colon === 0) continue;
      const field = colon < 0 ? line : line.slice(0, colon);
      let value = colon < 0 ? '' : line.slice(colon + 1);
      if (value.startsWith(' ')) value = value.slice(1);
      if (field === 'event') event = value;
      if (field === 'data') data.push(value);
    }
  }
  return events;
}
```

</details>
