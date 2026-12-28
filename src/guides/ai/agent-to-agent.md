---
title: "A2A: one agent asking another"
description: "Agent cards, tasks and their states, and what happens when a message is sent twice."
order: 22
checked: 2026-12-28
sources:
  - name: "A2A protocol specification"
    url: https://a2a-protocol.org/latest/specification/
  - name: "MCP specification"
    url: https://modelcontextprotocol.io/specification/2026-07-28
related:
  - ai/mcp-server
  - ai/durable-agent-runs
  - ai/human-approval
---

## In brief

Sometimes the thing you call is not a function but another agent, run by another team or company. It may take minutes, ask a question back or refuse. The **Agent2Agent protocol** (A2A) gives that a shape: a card that says what the agent offers, messages, and tasks with states.

MCP connects a model to tools and data. A2A connects agents that do not share memory or code. If the other side is a function with a schema, a tool is enough.

## How it works

The agent publishes an **agent card**, commonly at `/.well-known/agent-card.json`, naming its skills, endpoints and how to sign in. A client sends a message. The reply is either a message or a **task** with an id the server chose.

A task moves through states. It is working, then it ends as completed, failed, canceled or rejected. It can also stop to wait. With `TASK_STATE_INPUT_REQUIRED` it continues when the client sends another message with the same `taskId`. With `TASK_STATE_AUTH_REQUIRED` the agent may continue as soon as it gets the credential. A task that has ended takes no more messages. To follow up, send a new message in the same `contextId`, which groups related work.

Results can be polled, streamed or pushed to a webhook. Clients send the protocol version in an `A2A-Version` header.

The specification says that sending a message **may** be idempotent: a server can use `messageId` to spot a repeat, and need not. This model of a server does.

Save this as `tasks.mjs`.

```js
// The rules of a task, not the wire format.
const ENDED = new Set(["COMPLETED", "FAILED", "CANCELED", "REJECTED"]);

export function createAgent(work) {
  const tasks = new Map();
  const seen = new Map();
  let next = 0;
  return {
    send({ messageId, taskId, contextId, text }, caller) {
      const key = JSON.stringify([caller, messageId]);
      if (seen.has(key)) return seen.get(key);
      let task = taskId === undefined ? undefined : tasks.get(taskId);
      if (taskId !== undefined && (!task || task.owner !== caller)) return { error: "TaskNotFoundError" };
      if (task && contextId !== undefined && contextId !== task.contextId) return { error: "context mismatch" };
      if (task && ENDED.has(task.state)) return { error: "UnsupportedOperationError" };
      if (!task) {
        const id = `task-${++next}`;
        task = { id, contextId: contextId ?? `ctx-${next}`, owner: caller, state: "WORKING", history: [] };
        tasks.set(task.id, task);
      }
      task.history.push(text);
      task.state = work(task.history);
      const reply = { taskId: task.id, contextId: task.contextId, state: task.state };
      seen.set(key, reply);
      return reply;
    },
  };
}

// An invented booking agent: it needs a date before it can finish.
const agent = createAgent((history) => (history.some((t) => /\d{4}-\d{2}-\d{2}/.test(t)) ? "COMPLETED" : "INPUT_REQUIRED"));
const show = (label, result) => console.log(label.padEnd(24), result.error ?? `${result.taskId} ${result.state}`);

const first = { messageId: "m1", text: "Book the room" };
show("first message", agent.send(first, "acme"));
show("same message again", agent.send(first, "acme"));
show("someone else's task", agent.send({ messageId: "m9", taskId: "task-1", text: "?" }, "zed"));
show("the date", agent.send({ messageId: "m2", taskId: "task-1", text: "2027-01-12" }, "acme"));
show("after it ended", agent.send({ messageId: "m3", taskId: "task-1", text: "And lunch" }, "acme"));
show("new task, same context", agent.send({ messageId: "m4", contextId: "ctx-1", text: "Lunch 2027-01-12" }, "acme"));
```

It prints:

```text
first message            task-1 INPUT_REQUIRED
same message again       task-1 INPUT_REQUIRED
someone else's task      TaskNotFoundError
the date                 task-1 COMPLETED
after it ended           UnsupportedOperationError
new task, same context   task-2 COMPLETED
```

The protocol writes states as `TASK_STATE_INPUT_REQUIRED` and so on. The prefix is dropped here to keep the output short. A real server also checks who may use a `contextId`, which this one does not. It records a message before it acts, so that a crash cannot make a retry act twice, and it answers a repeat with the task as it is now.

## Where it breaks in production

- **A retry books twice.** The reply was lost, the client sent again and the server did not deduplicate. Ask the other team whether theirs does, and give actions their own idempotency key.
- **Another agent's text is treated as instructions.** It is data from outside your system. It can carry an injection, so validate it and do not let it choose your tools.
- **A task waits forever.** Nobody answers the question. Set a deadline and cancel.
- **A webhook is trusted.** Anyone who learns the address can post to it. Authenticate the sender, and fetch the task to confirm its state.
- **The card is believed.** A card says what an agent claims. Decide which agents you call, and pin where their cards come from.
- **Authority grows along the chain.** Your agent asks theirs, which asks a third. Pass the least access that each step needs, and record who asked for what.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| An MCP tool | Simple and typed. It can also ask for input, and run long with the Tasks extension | You see a tool, not another agent with its own tasks |
| A2A | Long tasks and a shared shape across vendors | More moving parts and another trust boundary |
| Polling | Easy to run behind any firewall | Delay and wasted requests |
| Streaming | Progress as it happens | A held connection that must be resumed |
| Push to a webhook | Nothing held open | You expose an endpoint and must secure it |

## Interview questions

### What is the difference between MCP and A2A? (junior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** MCP is how an application gives a model tools and context. A2A is how one agent asks another to do a piece of work and follows it, without seeing how the other is built.

**Follow-ups**
- Could you wrap an agent as a tool instead? When is that enough?

**Red flags**
- Treating them as competitors where you must pick one.

</details>

### A task asks for input. How does your interface handle it? (mid)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I show the question with the task it belongs to, keep the task id, and send the answer as a new message on that task. The state has to survive a reload, so it lives on my server. I show a way to cancel.

**Follow-ups**
- What if the task ended while the person was typing?

**Red flags**
- Holding an HTTP request open until the person answers.

</details>

### How do you call a partner's agent safely? (senior)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A fixed list of agents, credentials scoped to what this use needs, and only the data the task needs. Their replies are untrusted input: schema checked and never executed. Deadlines, idempotency for anything that acts, a person approves what cannot be undone, and a log of each exchange.

**Follow-ups**
- How do you test it when their agent changes its behaviour?

**Red flags**
- Forwarding your user's whole token to the partner.

</details>

### Your company wants every internal team to expose an agent. Advise. (staff)

<details><summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I ask what an agent adds over an API for each case. Most want a well described API or tool. Where the work is long, involves judgement or needs questions back, a common protocol pays off. Then there have to be shared rules: identity and delegation, a registry, tracing across calls, cost limits, and who answers when one agent's mistake spreads.

**Follow-ups**
- How do you stop two agents calling each other in a loop?

**Red flags**
- Adopting the protocol as the goal.

</details>

## Practise

**Exercise.** Add `cancel(taskId, caller)` to the sample. Only the owner may cancel, and only a task that has not ended.

**Expected result.** Cancelling a waiting task returns `CANCELED`. Sending to it afterwards gives `UnsupportedOperationError`. Another caller gets `TaskNotFoundError`, and cancelling a completed task returns an error.
