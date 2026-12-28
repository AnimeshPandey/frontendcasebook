---
title: "Stopping an agent that loops"
description: "Bound an agent run: step limits, token budgets, repeated call detection, time limits, what to tell the user and why cost grows faster than steps."
order: 45
checked: 2026-12-28
sources:
  - name: "OWASP: unbounded consumption"
    url: https://genai.owasp.org/llmrisk/llm102025-unbounded-consumption/
  - name: "Anthropic: building effective agents"
    url: https://www.anthropic.com/engineering/building-effective-agents
related:
  - ai/durable-agent-runs
  - ai/latency-and-cost
  - ai/human-approval
  - ai/tracing-agent-runs
---

## In brief

An agent runs until it decides it is done, so something else has to be able to stop it. Set limits in code, outside the model, and make stopping a normal result that keeps the work done so far.

## How it works

- **Step limit.** Anthropic's guidance says stopping conditions, such as a maximum number of iterations, are common.
- **Token and money budget** for each run, each user and each day.
- **Repeated calls.** The same tool with the same arguments and the same result usually means no progress. Allow for honest polling.
- **Time limit** for the run and for each tool.
- **Cost grows with history.** Each step sends what came before, so 50 steps cost far more than twice what 25 do.
- **On stopping,** return what was found, say why it stopped and offer to continue.
- **OWASP** lists unbounded consumption as a risk, including running up the bill on purpose.

Save this as `limits.mjs`.

```js
// A stand in for a model that repeats the same tool call until the tool succeeds.
const model = (history) =>
  history.some((h) => h.ok) ? { done: 'found it' } : { tool: 'search', args: { q: 'invoice 7' } };

function run(tool, { maxSteps = 50, maxRepeats = Infinity, budget = Infinity }) {
  const history = [];
  const calls = new Map();
  let tokens = 0;
  for (let step = 1; step <= maxSteps; step++) {
    const cost = 1200 + history.length * 400; // the whole history is sent every time
    if (tokens + cost > budget) return `stopped by the budget before step ${step}, ${tokens} tokens`;
    tokens += cost;
    const next = model(history);
    if (next.done) return `finished at step ${step}, ${tokens} tokens`;
    const key = JSON.stringify([next.tool, next.args]);
    calls.set(key, (calls.get(key) ?? 0) + 1);
    if (calls.get(key) > maxRepeats) return `stopped at step ${step}: the same call again, ${tokens} tokens`;
    history.push(tool(next.args));
  }
  return `stopped by the step limit of ${maxSteps}, ${tokens} tokens`;
}

const works = () => ({ ok: true });
const broken = () => ({ ok: false });
console.log('tool works:       ', run(works, {}));
console.log('step limit only:  ', run(broken, {}));
console.log('token budget:     ', run(broken, { budget: 30_000 }));
console.log('repeat detection: ', run(broken, { maxRepeats: 3 }));
```

It prints:

```text
tool works:        finished at step 2, 2800 tokens
step limit only:   stopped by the step limit of 50, 550000 tokens
token budget:      stopped by the budget before step 11, 30000 tokens
repeat detection:  stopped at step 4: the same call again, 7200 tokens
```



## Where it breaks in production

- **A failing tool retried for hours** by a model that keeps trying.
- **Only a step limit,** hit after most of the money is gone.
- **Retries at three layers** multiplying each other.
- **Child agents** with their own fresh budgets.
- **A limit that throws** and loses the partial result.
- **No alert,** so the first signal is the invoice.

## Trade-offs

| Limit | Catches | Misses |
|---|---|---|
| Steps | Long runs | Expensive steps |
| Tokens or money | Cost, whatever the cause | A cheap loop that never progresses |
| Repeated call | Stuck on one action | Loops with changing arguments |
| Wall clock | Hangs | Fast, costly loops |

## Interview questions

### How do you stop a runaway agent? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Enforce budgets for steps, tokens and time in the loop, detect repeats, cap tool retries, share the budget with child agents and alert on unusual spend.

**Follow-ups**

- Where do the limits live?
- What does the user see?

**Red flags**

- Asking the model to stop itself
- Only a step limit

</details>

### A run cost forty times the usual. How do you investigate? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read the trace: steps, tokens per step, which tool repeated and what it returned. Fix the cause, often an unhelpful error from a tool, then add a budget and a test for it.

**Follow-ups**

- What do you log?
- How do you catch it sooner?

**Red flags**

- Only lowering the limit
- No trace

</details>

### Why does cost grow faster than the number of steps? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each call includes the earlier messages and tool results, so tokens per step rise and the total grows roughly with the square. Caching lowers the price of repeated input, and trimming lowers the amount.

**Follow-ups**

- What would you trim first?
- Does caching change the shape?

**Red flags**

- Assuming a flat cost per step
- Not knowing history is resent

</details>

## Practise

**Exercise.** In `limits.mjs`, change the model's arguments to `{ q: 'invoice 7', attempt: history.length }`.

**Expected result.** Repeat detection no longer fires and the run reaches the step limit of 50. It only catches identical calls, which is why a budget is needed too.
