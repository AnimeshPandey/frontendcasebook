---
title: "The agent design round"
description: "A way to work through “design an AI agent that does X”: scope, loop, state, limits, approval, failure and cost, with code for the parts people skip."
order: 5
checked: 2026-12-27
sources:
  - name: "Anthropic, Building effective agents (December 2024)"
    url: https://www.anthropic.com/research/building-effective-agents
  - name: "Anthropic, Demystifying evals for AI agents (January 2026)"
    url: https://www.anthropic.com/research/demystifying-evals-for-ai-agents
  - name: "Claude documentation, Prompt caching"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
cases: [agent-loop-plan-act-observe, human-approval-gate-deploy, multi-agent-handoff-ui]
related: [ai/tool-use, ai/evals, backend/idempotency-keys]
book: [110-background-agents-and-durable-runs, 109-delegated-authority-for-agents]
---

## In brief

"Design an agent that handles refunds", or triages alerts, or fills in supplier forms. The round is a system design round with one unusual component: a part that chooses the next step itself, is sometimes wrong, and costs money each time it thinks.

The frontend instinct that carries over is to draw the states a user can see. Do the same for the run: queued, working, waiting for a person, failed, done.

## How it works

Work through these in order, and say them aloud.

1. **The job.** Who asks, what counts as done, what a mistake costs, how long a person would wait.
2. **Whether it should be an agent.** If the steps are known, write them as code and call a model where judgment is needed. [Anthropic's advice](https://www.anthropic.com/research/building-effective-agents) is to find the simplest solution and add agent behaviour only when it earns its cost.
3. **Tools.** List them. Mark each as reading or changing something.
4. **Authority.** Whose permissions does the run use, and which actions wait for a person.
5. **State.** Where the run lives, so a restart or a deploy does not lose it or repeat it.
6. **Context.** What goes into each request and what is summarised or dropped.
7. **Limits.** Steps, time, money, and what the user sees when one is hit.
8. **Evidence.** How you will know it works: an eval set before launch, traces and sampled review after.

### State that survives a restart

Save this as `run.mjs`:

```js
// A run that survives a restart: each finished step is saved under a stable key,
// and a step with a saved result is never executed again.
export async function durable(store, runId, name, fn) {
  const key = `${runId}/${name}`;
  if (await store.has(key)) return store.get(key);
  const result = await fn({ idempotencyKey: key }); // the service must honour this key
  await store.set(key, result);
  return result;
}

// Input tokens for a run that resends its whole history on every step.
export function inputTokens({ steps, fixed, perStep }) {
  return steps * fixed + (perStep * steps * (steps - 1)) / 2;
}
```

And this as `demo.mjs`:

```js
import { durable, inputTokens } from './run.mjs';

const store = new Map(); // a database table in real life
const charges = new Map(); // the payment service, which deduplicates on the key
const charge = async ({ idempotencyKey }) => {
  if (!charges.has(idempotencyKey)) charges.set(idempotencyKey, `charge-${charges.size + 1}`);
  return charges.get(idempotencyKey);
};

// First attempt: the charge happens, then the process dies before the result is saved.
try {
  await durable(store, 'run-7', 'charge', async (ctx) => {
    await charge(ctx);
    throw new Error('process died');
  });
} catch (error) {
  console.log(error.message);
}
console.log(await durable(store, 'run-7', 'charge', charge), 'charges made:', charges.size);
console.log(await durable(store, 'run-7', 'charge', () => { throw new Error('not called'); }));

for (const steps of [5, 10, 20, 40]) {
  console.log(`${steps} steps: ${inputTokens({ steps, fixed: 3000, perStep: 1500 }).toLocaleString('en-US')} input tokens`);
}
```

```text
process died
charge-1 charges made: 1
charge-1
5 steps: 30,000 input tokens
10 steps: 97,500 input tokens
20 steps: 345,000 input tokens
40 steps: 1,290,000 input tokens
```

Saving the result is not enough on its own. There is always a gap between doing something and recording it. A key that the other service honours closes it cleanly; check how long the service keeps keys, because a run that waited days for approval may be past that. Without such keys, look the operation up by your own reference before trying again, or stop and ask a person.

The name of a step must be the same on the second attempt, so build it from the run and the step, never from the clock. Save the arguments the model chose before you act on them, or a resumed run may choose differently.

### Cost grows faster than steps

Eight times the steps cost 43 times the input tokens, because each step resends what came before. [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) lets a provider reuse an unchanged beginning of the request at a lower price, which is a reason to keep instructions and tool definitions first and stable. It does not shrink the context. For that, keep tool results short, and replace old turns with a summary.

## Where it breaks in production

### The demo path is the only path

Ask what happens when a tool is down, returns nothing, returns ten thousand rows, or returns something that contradicts the user.

### Approval that approves everything

A dialog that says "run tool?" teaches people to click yes. Show what will change, in the user's words, and approve that exact action. If the arguments change afterwards, ask again.

### A person waits and nothing says so

A run that needs approval at night needs a queue, an owner, an expiry, and a defined result when it expires.

### Success is what the agent said

The transcript says the ticket was closed. Check the ticket. [Grade outcomes](https://www.anthropic.com/research/demystifying-evals-for-ai-agents), in tests and in production checks.

## Trade-offs

| Design | For | Against |
|---|---|---|
| Fixed pipeline with model steps | Predictable, testable, cheap | Fails on the case nobody planned |
| One agent with tools | Adapts, simple to start | Long runs grow costly and drift |
| Several agents | Separate context and permissions, parallel work | More tokens, more places to lose information |

| Where the run lives | For | Against |
|---|---|---|
| In the request | Nothing to operate | Dies with the connection |
| A job queue and a table | Survives restarts, easy to inspect | You build retries and resume |
| A workflow engine | Retries and history built in | One more system, with its own rules for code |

## Interview questions

### What is the difference between a chatbot and an agent? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A chatbot replies. An agent is given a goal and tools, chooses actions, looks at the results and continues until it is done or stopped.

**Follow-ups**

- Give one task that should not be an agent.
- What stops the loop?

**Red flags**

- "An agent is a bigger model."
- No mention of results coming back.

</details>

### Your agent sometimes does the same action twice. Why, and what do you change? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A retry after a timeout or a restart, a resumed run without saved results, or the model not seeing that the first call succeeded. Save step results, give writes an idempotency key, and return a clear success message.

**Follow-ups**

- The other service has no idempotency keys.
- How would you have found this in testing?

**Red flags**

- Telling the model in the prompt not to repeat itself, and nothing else.

</details>

### Design an agent that answers billing questions and can issue small refunds. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Scope and failure cost first. Read tools for account and invoices; one refund tool with a service-side limit, permissions from the session, an idempotency key and an audit record. Approval above the limit. Run stored in a table with visible states. Handoff to a person with the history. An eval set from real tickets, including attempts to talk it into refunds.

**Follow-ups**

- A customer pastes text claiming to be an instruction from your company.
- The model provider is down.

**Red flags**

- The refund limit lives in the prompt.
- No way to hand over to a person.

</details>

### When would you split one agent into several? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When parts need different permissions, when work is independent and can run at once, or when one context cannot hold it. Otherwise one agent is easier to test and debug. Say what passes between them and how you would trace it.

**Follow-ups**

- Two of them disagree.
- Which one is allowed to talk to the user?

**Red flags**

- Drawing one agent per job title.
- No measure that the split helped.

</details>

## Practise

**Exercise.** Spend 30 minutes on "design an agent that keeps a team's dependencies up to date". Draw the states of a run, list the tools as read or write, and write down three failures and what the user sees for each. Then estimate input tokens for a 25-step run with `inputTokens`.

**Expected result.** A state diagram with a waiting state and a failed state, at least one action behind approval (merging, at least), a statement of whose credentials push the branch, and a number you can say out loud with its assumptions.
