---
title: "Coding round: parse a stream in pieces"
description: "Read server-sent events from chunks cut anywhere: keep a buffer, decode bytes safely, follow the line rules and try every chunk size."
order: 10
checked: 2026-12-28
sources:
  - name: "HTML Standard: server-sent events"
    url: https://html.spec.whatwg.org/multipage/server-sent-events.html
  - name: "Encoding Standard"
    url: https://encoding.spec.whatwg.org/
related:
  - ai/streaming-through-your-server
  - backend/websockets-and-sse
  - coding/messy-data
  - ai/ag-ui-server
  - backend/node-streams-backpressure
---

## In brief

The network does not cut data where your format does. A parser must accept a chunk that ends in the middle of a line, a line ending or a character, keep the unfinished part and carry on. This comes up in coding rounds for AI and integration work.

## How it works

Keep two things between chunks: a decoder and a text buffer. Decode each chunk with `{ stream: true }`, so a character split across chunks waits for its other bytes. Split the buffer into lines, keep the last piece because it may be incomplete, and handle the rest.

The server-sent events rules are short. A line ends with CRLF, LF or CR. A line starting with a colon is a comment. The field name runs up to the first colon, and one space after it is dropped. `data` lines add up, joined by newlines, and a blank line sends the event. An event still unfinished when the stream ends is thrown away.

Save this as `stream.mjs`.

```js
// Reads server-sent events from chunks of bytes, however the network cut them.
function createParser(onEvent) {
  const decoder = new TextDecoder();
  let text = '';
  let data = [];
  let name = '';
  const line = (s) => {
    if (s === '') {
      if (data.length) onEvent({ event: name || 'message', data: data.join('\n') });
      data = [];
      name = '';
      return;
    }
    const colon = s.indexOf(':');
    if (colon === 0) return; // a comment, often a keep-alive
    const field = colon < 0 ? s : s.slice(0, colon);
    const value = colon < 0 ? '' : s.slice(colon + 1).replace(/^ /, '');
    if (field === 'data') data.push(value);
    if (field === 'event') name = value;
  };
  let skipLF = false;
  return (bytes) => {
    let chunk = decoder.decode(bytes, { stream: true });
    if (!chunk) return;
    // A CR ends its line at once. If an LF follows in the next chunk, it is the same line ending.
    if (skipLF && chunk[0] === '\n') chunk = chunk.slice(1);
    skipLF = chunk.endsWith('\r');
    const parts = (text + chunk).split(/\r\n|\n|\r/);
    text = parts.pop();
    parts.forEach(line);
  };
}

const wire = new TextEncoder().encode(': hello\r\nevent: token\r\ndata: caf\u00e9\r\n\r\ndata: two\ndata: lines\n\ndata: never ends');
for (const size of [1, 7, wire.length]) {
  const seen = [];
  const push = createParser((e) => seen.push(e));
  for (let i = 0; i < wire.length; i += size) push(wire.slice(i, i + size));
  console.log(String(size).padStart(3), JSON.stringify(seen.map((e) => [e.event, e.data])));
}
```

It prints:

```text
  1 [["token","café"],["message","two\nlines"]]
  7 [["token","café"],["message","two\nlines"]]
 77 [["token","café"],["message","two\nlines"]]
```

The same two events come out at every chunk size. The unfinished last event is dropped, as the standard says.

## Where it breaks in production

- **One chunk treated as one message.** It works on your machine and breaks behind a proxy.
- **Decoding each chunk alone.** A two byte letter cut in half becomes replacement characters.
- **CRLF split between chunks.** The CR ends one line and the LF appears to end an empty one, which dispatches or resets the event too early. Remember the CR and skip that LF. Holding the CR back instead delays or loses events that end in bare CR.
- **A buffer with no limit.** A sender that never sends a line ending fills your memory. Set a maximum and stop.
- **Parsing JSON before the event is complete.** Wait for the blank line.

## Trade-offs

| Approach | Gives | Costs |
| --- | --- | --- |
| `EventSource` in the browser | Parsing and reconnection for free | GET only, no custom headers |
| `fetch` and your own parser | Any method, headers and abort | You own these edge cases |
| A library | Fewer mistakes | A dependency, and you still must understand failures |

In the round, say which you would use at work, then write the parser.

## Interview questions

### Your parser works on your machine and drops events in production. What do you check (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Chunk boundaries. Local runs usually pass whole strings. Feed the same input one byte at a time and in uneven sizes, and check split characters, split CRLF and several events in one chunk.

**Follow-ups**

- How would you keep that from coming back?

**Red flags**

- Adding a delay between chunks.
- Splitting each chunk on newlines with no buffer.

</details>

### How do you keep memory bounded (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Cap the buffered line and the joined data, end the stream when exceeded and report it. Apply backpressure: do not read faster than you can handle events.

**Follow-ups**

- What limit would you choose and why?

**Red flags**

- Assuming the server is well behaved.

</details>

### What does `stream: true` do when decoding (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It tells the decoder that more bytes may follow, so an incomplete character at the end is held and finished by the next call.

**Follow-ups**

- What happens without it?

**Red flags**

- It makes decoding faster.

</details>

## Practise

**Exercise.** Delete the line that skips a leading LF after a CR, and run it again.

**Expected result.** Only the one byte run changes: the first event is reported as `message`, not `token`. CR and LF arrive separately, so the parser sees an extra blank line that resets the name.
