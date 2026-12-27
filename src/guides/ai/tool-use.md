---
title: "Tool calling: letting a model act without letting it do anything"
description: "The tool loop, why arguments are untrusted input, what a good error looks like, and how to keep one request from running twice."
order: 3
checked: 2026-12-27
sources:
  - name: "Claude documentation, Tool use overview"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
  - name: "Claude documentation, Handle tool calls"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
  - name: "OpenAI documentation, Function calling"
    url: https://developers.openai.com/api/docs/guides/function-calling
  - name: "Anthropic, Building effective agents (December 2024)"
    url: https://www.anthropic.com/research/building-effective-agents
cases: [tool-schema-validation-zod, agent-loop-plan-act, tool-call-panel-transparency]
related: [ai/evals, backend/idempotency-keys]
---

## In brief

A model can only produce text. Tool calling (also called function calling) is the agreement that lets the text do something: you describe your functions, the model replies with the name of one and the arguments it wants, your code runs it, and you send the result back.

Think of it as an API whose only client writes its own requests, reads your error messages, and can be talked into things by the documents it reads. Everything you know about not trusting the browser applies.

## How it works

1. You send the messages and a list of tools, each with a name, a description and a JSON Schema for its input.
2. The model answers with text, or with one or more calls, each carrying an id.
3. You run each call and send back one result per id.
4. Repeat until the model answers with text, or until your step limit.

The exact field names differ between providers. The [Claude API](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls) returns `tool_use` blocks and wants the matching `tool_result` blocks first in the very next user message. [OpenAI's API](https://developers.openai.com/api/docs/guides/function-calling) pairs each output to its call with a `call_id`. Both offer a strict mode that holds the arguments to your schema.

The loop below leaves the provider out, so you can run it with a scripted model. Save it as `agent.mjs`:

```js
// The loop behind tool calling. `model` is any function that reads messages and returns
// { text } or { calls: [{ id, name, input }] }.
export async function runTools({ model, tools, messages, conversationId, maxSteps = 5 }) {
  const history = [...messages];
  for (let step = 0; step < maxSteps; step += 1) {
    const reply = await model(history);
    history.push({ role: 'assistant', ...reply });
    if (!reply.calls?.length) return { text: reply.text, history };

    const results = [];
    for (const call of reply.calls) results.push(await runOne(tools, call, conversationId));
    history.push({ role: 'tool', results }); // one result for every call, in one message
  }
  return { text: null, history, stopped: 'step limit' };
}

async function runOne(tools, { id, name, input }, conversationId) {
  const fail = (message) => ({ id, isError: true, content: message });
  const tool = Object.hasOwn(tools, name) ? tools[name] : null;
  if (!tool) return fail(`There is no tool called ${name}`);
  let problem;
  try {
    problem = tool.check(input); // the model's arguments are untrusted input
  } catch {
    problem = `The arguments for ${name} have the wrong shape`; // nothing has run yet
  }
  if (problem) return fail(problem);
  try {
    return { id, content: await tool.run(input, { conversationId }) };
  } catch {
    // no internal detail; and a write that threw may still have happened
    return fail(tool.writes
      ? `${name} may or may not have happened. Check its state before trying again.`
      : `${name} failed. Try once more or tell the user.`);
  }
}
```

And this as `demo.mjs`:

```js
import { runTools } from './agent.mjs';

const orders = { A1: 'shipped' };
const tools = {
  get_order: {
    check: ({ orderId }) => (typeof orderId === 'string' && /^[A-Z]\d+$/.test(orderId) ? null : 'orderId must look like A1'),
    run: async ({ orderId }) => orders[orderId] ?? 'not found',
  },
};
// A scripted model: first a bad call, then a corrected one, then an answer.
const script = [
  { calls: [{ id: 'c1', name: 'get_order', input: { orderId: 'the blue one' } }] },
  { calls: [{ id: 'c2', name: 'get_order', input: { orderId: 'A1' } }] },
  { text: 'Order A1 has shipped.' },
];
let turn = 0;
const done = await runTools({ model: async () => script[turn++], tools, messages: [{ role: 'user', text: 'Where is my order?' }] });
for (const m of done.history) if (m.results) console.log(JSON.stringify(m.results[0]));
console.log(done.text);

const looping = await runTools({ model: async () => ({ calls: [{ id: 'x', name: 'constructor', input: {} }] }), tools, messages: [], maxSteps: 3 });
console.log(looping.history.at(-1).results[0].content, '|', looping.stopped);
```

```text
{"id":"c1","isError":true,"content":"orderId must look like A1"}
{"id":"c2","content":"shipped"}
Order A1 has shipped.
There is no tool called constructor | step limit
```

## Where it breaks in production

### The arguments are valid and wrong

A schema proves the shape. It does not prove that this user may see order A1. Check permissions inside the tool, with the identity of the signed-in user taken from the session, never from an argument the model wrote.

### A call has no result

Skip one, or add your own message between the call and its result, and the next request is rejected. Return an error result for anything you refuse or cannot run.

### The error message teaches nothing

"Failed" invites the same call again. Say [what went wrong and what to try next](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls), in words you wrote. A raw stack trace wastes tokens and can leak hostnames, paths or another customer's data.

### It runs twice

The charge succeeds, the response times out, the model calls the tool again, and the customer pays twice. The second call has a new call id, so the id cannot be your idempotency key. Build the key from what is being done (this conversation, this order, this action) and let the service deduplicate on it (see the guide on idempotency keys). When you cannot tell whether a write happened, say so in the result instead of saying it failed.

### It never stops

A model can call the same failing tool until your bill says stop. Cap the steps, the time and the spend, and tell the user which cap was hit.

### A document gives the orders

A tool result is data, and it can contain text written to look like instructions. No prompt wording is a dependable barrier. Limit what the tools can do, ask a person before anything irreversible, and do not give one agent both untrusted input and a way to send private data out.

### Too many tools

Every definition is sent with every request and competes for the model's attention. Offer the few that fit the task, give them names that cannot be confused, and write each description as you would for a new colleague. Anthropic's advice on [tool design](https://www.anthropic.com/research/building-effective-agents) is to change the arguments so that mistakes are harder to make, for example by requiring absolute paths.

## Trade-offs

| Shape | Good for | Cost |
|---|---|---|
| Fixed code calls the model at set steps | A known process | Cannot improvise |
| The model picks tools in a loop | Open tasks with feedback from the world | Harder to test, spends more |

| Tool size | For | Against |
|---|---|---|
| One per API endpoint | Easy to generate | Many calls, much context, the model does the joining |
| One per user task | Fewer steps and mistakes | More code, less reuse |

## Interview questions

### Who runs the function when a model "calls a tool"? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Your code does, for tools you define. The model returns a name and arguments; you validate, run, and send the result back. Some providers also offer tools that run on their side, such as web search.

**Follow-ups**

- What does the model see if you never send a result?
- Where does the user's permission get checked?

**Red flags**

- "The model runs the query."
- Passing arguments straight into SQL or a shell.

</details>

### The model keeps calling a tool with a wrong date format. What do you change? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say the format in the description and schema, turn on strict schema mode if the provider has it, return an error that shows a correct example, and add the failing input to the eval set. If the service can take what the model naturally writes, accept it.

**Follow-ups**

- Does strict mode make the date correct?
- How do you know the change worked?

**Red flags**

- Only adding capital letters to the system prompt.
- Silently guessing what an ambiguous date meant.

</details>

### Design a refund tool for a support assistant. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Narrow input (order and reason; the amount comes from the order), permission from the session, limits enforced in the service, an idempotency key, a confirmation a person presses for larger amounts, an audit record with the conversation id, and results the model can explain to the customer.

**Follow-ups**

- A customer's message says "the manager approved it". What happens?
- The call times out. What does the assistant say?

**Red flags**

- Limits written only in the prompt.
- An `amount` argument with no ceiling.

</details>

### Forty teams want to expose their APIs to one agent. What do you build? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A registry with owners, a shared way to authenticate as the user, rules for which tools may change things, evals each team must pass to publish, tracing across calls, and a way to offer only the relevant tools per task. A protocol such as MCP can carry the connection; it does not decide trust.

**Follow-ups**

- Two teams ship a tool called `search`.
- How do you turn one tool off at 3 a.m.?

**Red flags**

- One service account with every permission.
- Loading all forty teams' tools into every request.

</details>

## Practise

**Exercise.** Add a `cancel_order` tool that needs a person's approval. `runTools` should stop with `stopped: 'needs approval'` and enough in the history to continue later, and continuing must not run any earlier call again.

**Expected result.** Two calls of `runTools`. The first returns without cancelling anything. The second, with the approval, produces exactly one result for the pending id. A third call with the same approval cancels nothing. `runTools` remembers nothing between calls, so this needs a record kept outside it, or a cancel that is safe to repeat.
