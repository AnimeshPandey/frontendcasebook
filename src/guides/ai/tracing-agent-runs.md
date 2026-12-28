---
title: "Tracing an agent run"
description: "One agent answer is many model and tool calls. Trace them as spans, record tokens and outcomes, leave message text out by default and keep one trace id."
order: 26
checked: 2026-12-28
sources:
  - name: "OpenTelemetry: generative AI semantic conventions"
    url: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/README.md
  - name: "OpenTelemetry: generative AI client inference"
    url: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/client-inference.md
  - name: "OpenTelemetry: execute tool span"
    url: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.execute_tool.md
  - name: "OpenTelemetry: invoke agent span"
    url: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/registry/spans/gen_ai.invoke_agent.internal.md
  - name: "W3C: Trace Context"
    url: https://www.w3.org/TR/trace-context/
related:
  - backend/logs-metrics-traces
  - ai/evals
  - ai/latency-and-cost
---

## In brief

An agent's answer is a tree of calls. Without a trace you can see that it was slow or wrong and cannot say which step did it. Give each step a span with a parent, record the model, the tokens, the time and the outcome, and treat message text as sensitive data.

## How it works

- **Trace and span.** A trace is one request from start to end. A span is one operation inside it, with a start, an end, a parent and attributes.
- **Across services.** The W3C `traceparent` header carries a version, the trace id, the calling span id and flags, such as `00-0af7651916cd43dd8448eb211c80319c-b7ad6b7169203331-01`. A service that reads it adds its spans to the same trace.
- **Shared names.** OpenTelemetry has conventions for generative AI, now in their own repository and marked Development. A model call is named `{operation} {model}`, a tool call `execute_tool {tool}` and an agent `invoke_agent {agent}`. Token counts go in `gen_ai.usage.input_tokens` and `gen_ai.usage.output_tokens`.
- **Content.** The conventions say instrumentation should not capture instructions, messages or outputs by default. You can opt in to record them on spans, or store them elsewhere with their own access rules and record a reference.

The sample keeps only the shape: a tree, token counts and a status, with the text left out.

Save this as `trace.mjs`.

```js
import { randomBytes } from 'node:crypto';

const hex = (bytes) => randomBytes(bytes).toString('hex');

function createTracer({ captureContent = false } = {}) {
  const spans = [];
  return {
    spans,
    start(name, parent, { content, ...attributes } = {}) {
      const span = { name, traceId: parent?.traceId ?? hex(16), id: hex(8), parentId: parent?.id, attributes };
      if (captureContent && content) span.content = content;
      spans.push(span);
      return span;
    },
  };
}

const traceparent = (span) => `00-${span.traceId}-${span.id}-01`;

const tracer = createTracer();
const run = tracer.start('invoke_agent support', undefined, {});
const tokens = (input, output) => ({ 'gen_ai.usage.input_tokens': input, 'gen_ai.usage.output_tokens': output });
tracer.start('chat small-model', run, { ...tokens(900, 40), content: 'Where is order 4411?' });
const tool = tracer.start('execute_tool find_order', run, {});
const call = tracer.start('GET /orders/4411', tool, { status: 504 });
tracer.start('execute_tool find_order', run, {});
tracer.start('chat small-model', run, { ...tokens(1400, 80), content: 'It ships today.' });

const depth = (span) => (span.parentId ? 1 + depth(tracer.spans.find((s) => s.id === span.parentId)) : 0);
let input = 0;
for (const span of tracer.spans) {
  input += span.attributes['gen_ai.usage.input_tokens'] ?? 0;
  const status = span.attributes.status ? ` (${span.attributes.status})` : '';
  console.log('  '.repeat(depth(span)) + span.name + status);
}
console.log(`input tokens in the run: ${input}`);
console.log(`message text recorded: ${tracer.spans.some((s) => s.content)}`);
console.log(`header carries the run's trace id: ${traceparent(call).split('-')[1] === run.traceId}`);
```

It prints:

```text
invoke_agent support
  chat small-model
  execute_tool find_order
    GET /orders/4411 (504)
  execute_tool find_order
  chat small-model
input tokens in the run: 2300
message text recorded: false
header carries the run's trace id: true
```

The last line checks that the header sent with the order request carries the run's trace id. A service that receives it can add its spans to the same tree.

## Where it breaks in production

- **The trace splits.** A queue or a background job drops the context. Put `traceparent` in the job itself.
- **Sampling loses the rare failure.** If you keep a random slice, keep every error and every unusually expensive run as well.
- **Text ends up where it should not.** Prompts hold names, addresses and documents, and many people can read a tracing tool.
- **Names move.** The conventions are still in Development. Pin the version you emit and keep a mapping.
- **Ids used as metric labels.** A user id or a run id as a label creates a series for each value and the bill follows. Keep ids on spans.
- **Missing usage.** A stream that is cut off may never report its token count. Record that it is unknown rather than zero.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Record message text on spans | Fastest debugging | Sensitive data in the tool, large volume |
| Store text apart, record a reference | Separate access and deletion | More to build |
| Record no text | Least exposure | Some bugs cannot be reproduced |
| Keep every trace | Nothing is missing | Storage cost |
| Decide at the end which to keep | Errors and slow runs survive | Spans must be held until then |

## Interview questions

### How does a span differ from a log line? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A span has a start, an end and a parent, so spans form a tree with durations. A log line is one moment. Logs can carry the trace id so that both can be read together.

**Follow-ups**

- What does the parent tell you?

**Red flags**

- Saying they are the same thing with another name.

</details>

### An agent answer took 40 seconds. How do you find out why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Open its trace and look for the longest children and for the number of steps. Common causes are a slow tool, retries, a long history sent to the model, or calls run one after another that could run together.

**Follow-ups**

- There are twelve model calls. Is that a bug?

**Red flags**

- Guessing that the model is slow without looking.

</details>

### Users say answers got worse last week. Nothing failed. How do traces help? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Group runs by prompt version, model version and tool results, and compare before and after. Join user feedback to the trace id. Turn the bad runs into evaluation cases.

**Follow-ups**

- You record no message text.

**Red flags**

- Looking only at error rates.

</details>

### Design tracing for agents at a company with strict data rules. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Text off by default. Where it is needed, store it apart with its own access, retention and deletion, and record who reads it. Keep counts, timings, versions and outcomes on the spans. Test that no prompt reaches the tracing tool.

**Follow-ups**

- A user asks for deletion.

**Red flags**

- Recording everything and promising to clean it up later.

</details>

## Practise

**Exercise.** Give every span in `trace.mjs` a start and an end, using numbers you choose. Print the direct child of the root that took longest.

**Expected result.** The program names the step you made longest. The durations of the root's children, added up, are no more than the root's duration, because this run does one thing at a time.
