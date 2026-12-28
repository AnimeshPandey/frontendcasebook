---
title: "Multi-agent systems: when one is not enough"
description: "Several agents can read in parallel and cost much more. Learn the orchestrator and worker pattern, what to hand over and when one agent is the better design."
order: 25
checked: 2026-12-28
sources:
  - name: "Anthropic: how we built our multi-agent research system"
    url: https://www.anthropic.com/research/multi-agent-research-system
  - name: "Cognition: do not build multi-agents (2025)"
    url: https://cognition.com/blog/dont-build-multi-agents
  - name: "Cognition: multi-agents, what is working (April 2026)"
    url: https://cognition.com/blog/multi-agents-working
related:
  - ai/agent-design-round
  - ai/durable-agent-runs
  - ai/agent-to-agent
  - ai/latency-and-cost
---

## In brief

A multi-agent system is several model loops, each with its own context window. It helps when the work splits into parts that do not depend on each other, such as searching many sources. It hurts when the parts have to agree, such as changing one codebase together. Start with one agent and add others when you can name what they buy.

## How it works

- **Orchestrator and workers.** A lead plans, hands out subtasks and merges the results. Each worker has its own context, tools and instructions, and returns a short result. Anthropic describes this shape for its research feature.
- **Handoff.** One agent passes the conversation to another, for example from triage to billing. Only one is talking at a time.
- **What a subtask carries.** An objective, the output format, which tools and sources to use, and where the task ends. Without these, Anthropic found that workers duplicate work and leave gaps.
- **Where results go.** Large outputs can be saved by the worker, which passes back a reference. The lead then does not have to repeat them.
- **Limits.** On workers running at once, on total tokens and on depth.

Anthropic reports that in its data agents used about 4 times the tokens of a chat, and multi-agent systems about 15 times. On its own research evaluation a lead with helpers beat a single agent by 90.2%. Both figures are one company's results for one kind of work.

Save this as `fanout.mjs`.

```js
async function fanOut(tasks, run, { limit, budget }) {
  const results = [];
  let spent = 0;
  let next = 0;
  async function worker() {
    while (next < tasks.length) {
      const i = next++;
      const task = tasks[i];
      if (spent >= budget) {
        results[i] = `${task}: skipped, budget spent`;
        continue;
      }
      try {
        const { text, tokens } = await run(task);
        spent += tokens;
        results[i] = `${task}: ${text}`;
      } catch (error) {
        results[i] = `${task}: failed, ${error.message}`;
      }
    }
  }
  await Promise.all(Array.from({ length: limit }, worker));
  return { results, spent };
}

// Stands in for a subagent. The token counts are made up.
async function subagent(task) {
  if (task === 'security') throw new Error('search timed out');
  return { text: 'report ready', tokens: 60 };
}

const tasks = ['pricing', 'security', 'reviews', 'roadmap', 'team'];
const { results, spent } = await fanOut(tasks, subagent, { limit: 2, budget: 100 });
console.log(results.join('\n'));
console.log(`spent ${spent} of a budget of 100`);
```

It prints:

```text
pricing: report ready
security: failed, search timed out
reviews: report ready
roadmap: report ready
team: skipped, budget spent
spent 180 of a budget of 100
```

The run ends at 180 on a budget of 100. The check sees only finished work. A task starts while spending is under the budget, whatever it will cost, so reviews and roadmap both start when 60 is spent. The failed task added nothing here; in a real system a failed call can still be billed, so record it.

## Where it breaks in production

- **Conflicting assumptions.** Two workers each decide something the other never hears about. Cognition argued against parallel agents in 2025, because actions carry decisions that were never written down. In April 2026 it reported setups that work, where several agents contribute and only one writes. It also found that a reviewing agent does better without the writer's context.
- **Effort that does not fit the question.** Anthropic saw early versions start 50 workers for a simple query. Say in the lead's instructions how much each kind of question deserves.
- **One slow worker.** If the lead waits for all of them, the slowest sets the pace. Give each a time limit, and say which parts are missing from the answer.
- **Restarting from the top.** A long run that fails late is expensive to repeat. [Record the steps and resume](/guides/ai/durable-agent-runs/).
- **Releases.** Runs are still going when you deploy. Anthropic shifts traffic gradually so that running agents keep their old version.
- **Text passed along as orders.** A worker that reads web pages can return instructions written by a stranger. The lead must treat worker output as data.

## Trade-offs

| Design | Fits | Costs |
|---|---|---|
| One agent with more tools | Most tasks | A long context that fills up |
| Fixed pipeline, your code picks the next step | Steps you already know | No room to change course |
| Orchestrator and workers | Independent searches, broad questions | Many more tokens, harder debugging |
| Handoffs between specialists | Support with distinct areas | Context lost at the handoff |

## Interview questions

### What is an orchestrator and worker design? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One model call loop plans and delegates. Others each do a part with their own context and tools, and report back. The first puts the answer together.

**Follow-ups**

- Why does a separate context help?

**Red flags**

- Saying more agents are always smarter.

</details>

### When would you not use several agents? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** When the parts depend on each other or all need the same context, when the steps are known and code can run them, and when the answer is not worth several times the tokens.

**Follow-ups**

- Is writing code a good fit?

**Red flags**

- Choosing it because the diagram looks organised.

</details>

### Design a research assistant with helpers. How do you stop it from spending without limit? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A budget for the run that is checked before each worker starts, a limit on how many run at once, a limit on steps for each worker and on depth, and a time limit. Reserve an estimate before starting and cap each worker at that amount, or running workers will take you past the budget. Say in the answer what was skipped.

**Follow-ups**

- A worker fails. Was it free?

**Red flags**

- A limit on the number of workers only.
- Checking spend after the run.

</details>

### Two workers return results that contradict each other. What happens next? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the source with every claim. The lead compares them, checks the sources or sends a narrower follow-up, and if it cannot settle the point it shows both to the user. An evaluation set should include such conflicts.

**Follow-ups**

- Who decides which source wins?

**Red flags**

- Taking whichever finished first.
- Averaging two numbers.

</details>

## Practise

**Exercise.** Change `fanOut` so that it reserves an estimate of 60 tokens before a task starts and releases it afterwards. Start a task only if what is spent, what is reserved and the estimate fit the budget of 100. Run it.

**Expected result.** Only the pricing task runs and the total is 60 of 100. The second worker finds no room and skips the rest, so the budget holds at the price of less parallel work.
