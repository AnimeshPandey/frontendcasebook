# @frontendcasebook/agent-tape

Replay a written script of agent events, a tape, with the same bytes and the same timing on every run. Text, tool calls, errors, a long pause, a dropped connection and an interrupt waiting for approval are all lines on the tape. You get the run as an async iterator, a `ReadableStream`, server-sent events or a `fetch` mock. No dependencies and no framework.

It is the player behind the agent challenges on [The Frontend Casebook](https://frontendcasebook.com/challenges/), where each challenge's chat UI is tested against a tape. The [Stream Recorder](https://github.com/frontendcasebook/casebook-extensions/tree/main/extensions/stream-recorder) DevTools panel saves a real stream as a tape.

```sh
npm install --save-dev @frontendcasebook/agent-tape
```

## A tape

Each event is `[ms from the start of the run, event]`. Events follow [AG-UI](https://docs.ag-ui.com/) names, but any object works.

```js
export default {
  start: [
    {
      when: 'order',
      drop: 4,
      events: [
        [0, { type: 'RUN_STARTED', threadId: 't1', runId: 'r1', protocolVersion: '1.0' }],
        [20, { type: 'TEXT_MESSAGE_START', messageId: 'm1', role: 'assistant' }],
        [40, { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'Looking up ' }],
        [90, { type: 'TOOL_CALL_START', toolCallId: 'c1', toolCallName: 'get_order' }],
        [95, { type: 'TOOL_CALL_END', toolCallId: 'c1' }],
        [1300, { type: 'TEXT_MESSAGE_CONTENT', messageId: 'm1', delta: 'It ships today.' }],
        [1310, { type: 'TEXT_MESSAGE_END', messageId: 'm1' }],
        [1360, { type: 'RUN_FINISHED', threadId: 't1', runId: 'r1' }],
      ],
    },
  ],
};
```

- `start`, `resume` and `send` each hold rules. The first rule whose `when` matches the input plays. `when` can be a function, a RegExp or a substring of the input's JSON. A bare list of events is one rule that always matches.
- `variant` on a rule plays it only in that variant, such as a slow network.
- `drop: 4` loses the connection after event 4, at the time event 5 was due. The run throws an error named `ConnectionLost`. `reconnect({ runId, after: 4 })` picks up after event 4, and the drop does not happen twice. `reconnect: { back: 1, after: 150, fail: false }` on the rule repeats one event, waits 150 ms or fails again.
- `RUN_FINISHED` with `outcome: { type: 'interrupt', interrupts: [...] }` waits for `resume(answers)`. The resume must answer every open interrupt, before any `expiresAt`. The same answers in any order replay the same run.
- An event can be a function, `({ input, now, started }) => event`. It is called once per run and the result is cached, so a reconnect sees the same event.
- Input that no rule matches gets `RUN_STARTED` then `RUN_ERROR`, never a hang.

## Use

```js
import { createAgent, toSSE, mockFetch } from '@frontendcasebook/agent-tape';
import tape from './order.tape.js';

const agent = createAgent(tape);
for await (const event of agent.start({ text: 'Where is my order?' })) render(event);

new Response(toSSE(agent.start('order')), { headers: { 'content-type': 'text/event-stream' } });

globalThis.fetch = mockFetch(createAgent(tape));
```

`createAgent(tape, { variant, log, now })` returns `start`, `reconnect`, `resume` and `send`. Each takes `{ signal }` and stops when it aborts. `log` collects every call with how far it got. `now` fixes the clock that events written as functions see.

`mockFetch` answers any URL whose last path segment is `start`, `reconnect`, `resume` or `send`, reading the JSON body as the input, and returns server-sent events. Every other path is a 404.

`toStream(events)` gives the events as objects. `toSSE(events)` gives them as server-sent events. Cancelling either stream stops the run.

Every event the player hands you has a `seq` number for `reconnect`. It is not part of AG-UI, so over SSE it travels as the `id:` line and stays out of the data. An AG-UI client ignores that line and gets only the fields your tape wrote. If your own code reads the stream and reconnects, take the number from `id:`.

`@frontendcasebook/agent-tape/core` is `createAgent` alone, 2 kB minified and gzipped, for pages that only need the iterator.

## Nasty tapes

`nasty/` holds 16 small runs that break chat and agent screens: words cut in half, a link that runs code, a dropped connection that repeats itself, an approval that has already expired. Each file has a `title`, an `expect` (what a good interface does) and plays as it is:

```js
import { createAgent } from '@frontendcasebook/agent-tape';
import tape from '@frontendcasebook/agent-tape/nasty/link-that-runs-code.json' with { type: 'json' };

for await (const event of createAgent(tape).start({})) render(event);
```

The list, with what to expect from each, is at [frontendcasebook.com/tapes](https://frontendcasebook.com/tapes/).

## Changes

- 0.2.0: breaking over SSE. `seq` is the `id:` line and no longer a field in the data, so code that read `data.seq` must read `id:`. The tapes in `nasty/` declare AG-UI `protocolVersion` 1.0.
- 0.1.0: first release.

## Compared with the AI SDK and MSW

| | agent-tape | AI SDK test helpers | MSW |
|---|---|---|---|
| What it stands in for | The agent's event stream, at the app's own boundary | The model, inside the AI SDK | The network |
| Timing | Each event at its own time | `simulateReadableStream`: one delay before the first chunk, one between the rest | You write it in the handler |
| Drops, reconnects, interrupts | On the tape | You write them | You write them |
| Needs | Nothing | The AI SDK | MSW, and a service worker in the browser. Its `sse` namespace works in the browser only, because Node has no `EventSource` |

They work together. To test through the network with MSW, return `new Response(toSSE(agent.start(body)))` from an `http.post` handler. If your app calls a model through the AI SDK, its `MockLanguageModelV4` is the closer fit.

## Safety and support

- It runs where you call it and sends nothing anywhere. No runtime dependencies.
- Releases will be published by `.github/workflows/publish-agent-tape.yml` from a tag named `agent-tape-v<version>`, through npm trusted publishing with provenance.
- Report a security problem privately through the [security policy](https://github.com/AnimeshPandey/frontendcasebook/security/policy). Anything else: [open an issue](https://github.com/AnimeshPandey/frontendcasebook/issues).

MIT licence.
