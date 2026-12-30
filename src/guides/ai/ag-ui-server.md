---
title: "AG-UI from the server: a run a screen can trust"
description: "The events an agent backend sends, the order they must keep, how a run ends and how it pauses for a person."
order: 16
checked: 2026-12-30
sources:
  - name: "AG-UI 1.0: event schema"
    url: https://docs.ag-ui.com/spec/1.0/schema
  - name: "AG-UI 1.0: interrupt and resume"
    url: https://docs.ag-ui.com/spec/1.0/basic/patterns/interrupt-resume
  - name: "AG-UI: Events"
    url: https://docs.ag-ui.com/concepts/events
  - name: "AG-UI: Interrupts"
    url: https://docs.ag-ui.com/concepts/interrupts
  - name: "AG-UI 1.0: snapshots and patches"
    url: https://docs.ag-ui.com/spec/1.0/basic/patterns/snapshots
  - name: "AG-UI 1.0: base protocol, including null values"
    url: https://docs.ag-ui.com/spec/1.0/basic
  - name: "AG-UI 1.0: processing model"
    url: https://docs.ag-ui.com/spec/1.0/basic/processing
  - name: "AG-UI 1.0: transports and truncated runs"
    url: https://docs.ag-ui.com/spec/1.0/basic/transports
  - name: "AG-UI issue 2300: a cut-off stream resolves as success"
    url: https://github.com/ag-ui-protocol/ag-ui/issues/2300
  - name: "RFC 6902: JSON Patch"
    url: https://www.rfc-editor.org/rfc/rfc6902.html
related:
  - ai/streaming-through-your-server
  - ai/tool-use
---

## In brief

AG-UI is a protocol for what an agent sends to the screen while it works: a stream of typed events. The screen can only be right if the server keeps the order, closes what it opens and always says how the run ended.

## How it works

This guide follows AG-UI 1.0. A run starts with `RUN_STARTED` and ends with `RUN_FINISHED` or `RUN_ERROR`. A run that fails before it starts can send only `RUN_ERROR`. In between, a text message is a start, some content and an end, joined by a `messageId`. A tool call is a start, pieces of arguments and an end, joined by a `toolCallId`, and its result can follow. Shared state is sent whole as a snapshot or in parts as a delta, which is a JSON Patch.

The TypeScript client for 1.0 is strict about what it reads. It drops an event of a type it does not know and removes a field it does not know, with a warning, so put your own data in `metadata`. The spec says the Python and .NET SDKs do not strip yet. An optional field with no value must be left out, not sent as `null`. We sent `@ag-ui/client` 1.0.9 a message whose `name` was `null`, and another whose `metadata` was `null`. It failed both runs. Check what your serialiser writes for an empty value.

The easy mistake is a server that stops emitting when something throws. Save this as `run.mjs`:

```js
// Turns an agent's steps into events. Whatever is opened is closed, and every run says how it ended.
export async function* run({ threadId, runId }, steps, log = () => {}) {
  let open = null;
  const close = () => {
    const end = open;
    open = null;
    return end;
  };
  yield { type: 'RUN_STARTED', threadId, runId, protocolVersion: '1.0' };
  try {
    for await (const step of steps) {
      if (step.type === 'text') {
        if (open?.messageId !== step.id) {
          if (open) yield close();
          yield { type: 'TEXT_MESSAGE_START', messageId: step.id, role: 'assistant' };
          open = { type: 'TEXT_MESSAGE_END', messageId: step.id };
        }
        if (step.delta) yield { type: 'TEXT_MESSAGE_CONTENT', messageId: step.id, delta: step.delta };
      } else if (step.type === 'tool') {
        const args = JSON.stringify(step.args ?? {}); // may throw, so do it before opening the call
        if (open) yield close();
        yield { type: 'TOOL_CALL_START', toolCallId: step.id, toolCallName: step.name };
        yield { type: 'TOOL_CALL_ARGS', toolCallId: step.id, delta: args };
        yield { type: 'TOOL_CALL_END', toolCallId: step.id };
      }
    }
    if (open) yield close();
    yield { type: 'RUN_FINISHED', threadId, runId, outcome: { type: 'success' } };
  } catch (error) {
    log(error); // the detail stays on the server
    if (open) yield close();
    yield { type: 'RUN_ERROR', message: 'The run failed. Try again.', code: 'agent_failed' };
  }
}
```

Save this as `run-check.mjs`:

```js
import { run } from './run.mjs';

async function* steps() {
  yield { type: 'text', id: 'm1', delta: 'Checking ' };
  yield { type: 'text', id: 'm1', delta: 'the order.' };
  yield { type: 'tool', id: 't1', name: 'getOrder', args: { id: 7 } };
  yield { type: 'text', id: 'm2', delta: 'It is' };
  throw new Error('model connection lost: key sk-not-a-real-key');
}

for await (const event of run({ threadId: 'a', runId: 'r1' }, steps())) {
  console.log(event.type, event.messageId ?? event.toolCallId ?? event.code ?? '');
}
```

It prints:

```text
RUN_STARTED 
TEXT_MESSAGE_START m1
TEXT_MESSAGE_CONTENT m1
TEXT_MESSAGE_CONTENT m1
TEXT_MESSAGE_END m1
TOOL_CALL_START t1
TOOL_CALL_ARGS t1
TOOL_CALL_END t1
TEXT_MESSAGE_START m2
TEXT_MESSAGE_CONTENT m2
TEXT_MESSAGE_END m2
RUN_ERROR agent_failed
```

The error goes to your log and the screen gets a plain message. This server skips empty text because it adds nothing. AG-UI 1.0 allows an empty delta, so your client must accept one.

To wait for a person, finish the run with an outcome of type `interrupt` that lists what is being asked. Send any state and message snapshots the client needs before that ending. The client answers by starting a new run on the same thread with a `resume` entry for every open interrupt, and it must refuse to send input that leaves one out. A server that stored the interrupts must not act on a missing answer, but the protocol does not require it to remember them. For a paused tool call, the new run does not send the call again. It sends the result with the same `toolCallId`.

## Where it breaks in production

### The stream just stops

A process restarts, or a proxy cuts an idle connection. If the connection stays open and silent, the screen waits for ever, so the client needs a timeout and a way to ask what happened to the run.

If the response ends normally before the run has, the TypeScript client does not tell you. We cut streams off before `RUN_FINISHED` and gave them to `@ag-ui/client` 1.0.9. `runAgent()` resolved, no failure callback ran and the half message stayed in the list. The spec says a client must not report such a run as successful, and this is [an open issue](https://github.com/ag-ui-protocol/ag-ui/issues/2300). Until it is fixed, note which ending arrived. Save this as `ending.mjs`:

```js
// runAgent resolving does not mean the run finished, so note which ending arrived.
export async function runToItsEnd(agent, input = {}) {
  let ending = 'cut off';
  await agent.runAgent(input, {
    // One response can replay an earlier run before this one, so each start resets the answer.
    onRunStartedEvent: () => { ending = 'cut off'; },
    onRunFinishedEvent: ({ event }) => { ending = event.outcome?.type ?? 'success'; },
    onRunErrorEvent: () => { ending = 'error'; },
  });
  return ending;
}
```

To try it, run `npm install @ag-ui/client` and save this as `ending-check.mjs`:

```js
import { HttpAgent } from '@ag-ui/client';
import { runToItsEnd } from './ending.mjs';

const start = { type: 'RUN_STARTED', threadId: 't', runId: 'r', protocolVersion: '1.0' };
for (const rest of [
  [{ type: 'RUN_FINISHED', threadId: 't', runId: 'r' }],
  [{ type: 'RUN_ERROR', message: 'Try again.' }],
  [], // the stream closes with no ending
]) {
  const body = [start, ...rest].map((e) => `data: ${JSON.stringify(e)}\n\n`).join('');
  globalThis.fetch = async () => new Response(body, { headers: { 'content-type': 'text/event-stream' } });
  console.log(await runToItsEnd(new HttpAgent({ url: 'http://agent.test/' }), { runId: 'r' }));
}
```

It prints:

```text
success
error
cut off
```

A run paused for approval also ends with `RUN_FINISHED`, so this returns `interrupt` for it. A connection that breaks with a network error is different: `runAgent()` rejects.

### Patches applied to the wrong state

A delta is missed or applied twice and the screen drifts. It can also drift with no error. AG-UI 1.0 says a patch that cannot be applied must not be applied in part, that the client must report the failure, and that it may carry on with the old value. We gave `@ag-ui/client` 1.0.9 a delta with one good operation and one bad one: it skipped both, logged a warning and did not fail the run. So send a snapshot when a client joins or resumes, when it says it is lost, and whenever you cannot be sure it applied everything.

### Acting before the arguments are complete

Arguments arrive in pieces. Show them if you like, but run nothing until the call has ended and the whole value has been checked.

### An approval that no longer matches

The run pauses, the world changes and the person approves something stale. Store exactly what was asked, and check it again when the answer arrives.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Snapshots only | Simple and self healing | Large and repetitive |
| Deltas | Small and quick | Order matters and errors accumulate |
| One run per turn | Clear endings | A new run to resume after a pause |
| Detailed error text | Easier support | Leaks what is inside |

## Interview questions

### Why does every run need an ending event? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Without one the screen cannot tell a slow agent from a dead one, so the spinner stays. Finish or error is what lets it stop, keep what arrived and offer to try again.

**Follow-ups**

- What if the process dies before it can send either?

**Red flags**

- Relying on the connection closing to mean success.

</details>

### A tool needs approval. Walk me through the events. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Send the tool call, then finish the run with an interrupt outcome that refers to it. The screen shows what will happen. The answer comes back as a resume on a new run, and the server checks it against what it stored before doing anything.

**Follow-ups**

- What if two interrupts are open and only one is answered?

**Red flags**

- Holding the connection open for hours while waiting.

</details>

### Design reconnect for long runs. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The run must not live only in the request. Store events with a sequence number as they are produced, let a client ask for everything after the last one it has, and start it from a snapshot when the gap is too large. Make tool effects safe to repeat, because the worker may restart too.

**Follow-ups**

- How long do you keep the events, and why?

**Red flags**

- Running the agent again to rebuild the screen.

</details>

## Practise

**Exercise.** Add `state` steps to `run`, each holding the whole state. Send the first as a snapshot and the rest as JSON Patch deltas worked out from a copy of the previous state, escaping `~` and `/` in paths.

**Expected result.** The first state event of a run is a snapshot, later ones are deltas and applying them in order to the snapshot gives the final state.
