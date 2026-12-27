---
title: "Durable agent runs: survive a restart without doing it twice"
description: "Write down each step's result, replay instead of repeating and make every effect safe to try again."
order: 19
checked: 2026-12-27
sources:
  - name: "Temporal: Workflow Execution"
    url: https://docs.temporal.io/workflow-execution
  - name: "AG-UI: Interrupts"
    url: https://docs.ag-ui.com/concepts/interrupts
related:
  - ai/tool-use
  - backend/sagas
  - backend/idempotency-keys
---

## In brief

An agent run can take minutes or days. Servers restart during it. A durable run picks up where it was, and the customer is not charged again because a process died at a bad moment.

## How it works

Keep the run's history outside the process. Before a step, look for its result. If it is there, use it. If not, do the step and write the result down.

Save this as `durable.mjs`:

```js
// Finished steps are read back after a restart. An unfinished step runs again with the same key.
// The Map stands in for a database table.
export async function runDurable(journal, runId, workflow) {
  let position = 0;
  const step = async (name, effect) => {
    const key = `${runId}:${position++}:${name}`;
    if (journal.has(key)) return journal.get(key);
    const result = await effect(key);
    journal.set(key, result);
    return result;
  };
  return workflow(step);
}
```

Save this as `durable-check.mjs`:

```js
import { runDurable } from './durable.mjs';

const journal = new Map();
const charges = new Map(); // the payment service's own record, by idempotency key
const calls = [];
let dies = true;

const workflow = async (step) => {
  const amount = await step('lookup', async () => (calls.push('lookup'), 40));
  await step('charge', async (key) => {
    calls.push('charge');
    if (!charges.has(key)) charges.set(key, amount);
    if (dies) {
      dies = false;
      throw new Error('process died after charging');
    }
    return 'paid';
  });
  await step('email', async () => (calls.push('email'), 'sent'));
  return 'finished';
};

await runDurable(journal, 'r1', workflow).catch((error) => console.log(error.message));
console.log(await runDurable(journal, 'r1', workflow));
console.log(calls.join(' '));
console.log('charges made:', charges.size);
```

It prints:

```text
process died after charging
finished
lookup charge charge email
charges made: 1
```

The charge was attempted twice. It happened once because the service recognised the key. A journal cannot close the gap between doing something and writing that you did it, so the effect itself must be safe to repeat.

Model calls are steps too. Record what the model answered and replay the record, because asking again may give a different answer and send the run another way. Engines such as Temporal do this bookkeeping and check, on replay, that your code asks for the same things in the same order.

## Where it breaks in production

### The code changed under a running job

A deploy inserts a step and every later position shifts. A step that was cut off then gets a new key, and this sample would do its effect again, for example charge twice. Record each step's name and key before its effect, refuse to continue on a mismatch, and version the workflow or finish old runs on old code.

### Two workers take one run

Both see no result and both act. Claim the run with a lease, and keep the effects safe in case the lease lapses.

### Waiting for a person

A run that holds a thread for a day blocks and dies on deploy. Save the question, end the process and start again when the answer arrives.

### The history grows

A long conversation replays slowly and fills storage. Checkpoint the state and keep a limit.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| A table and a queue | Few parts, easy to see | You write retries, leases and timers |
| A workflow engine | Those come built in | A system to run and rules for your code |
| Checkpoint state only | Small and fast to resume | Less history to inspect |
| Full history | Replay and audit | Storage and versioning care |

## Interview questions

### What happens if the server restarts mid run? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** If state lives in memory, the run is lost. Store the steps and results, so another process can continue from the last finished one.

**Follow-ups**

- What does the user see meanwhile?

**Red flags**

- "We would just run it again."

</details>

### A tool call succeeded but you never got the reply. What now? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat it as unknown. Retry with the same idempotency key, or ask the service what happened to that key. If the service offers neither, record it and get a person to check before acting again.

**Follow-ups**

- How long does the service remember keys?

**Red flags**

- Assuming failure and doing it again.

</details>

### Design a run that can pause for days and survive deploys. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Persisted history, workers that claim runs with leases, recorded model and tool results, idempotent effects, timers for expiry, versioned code paths, a way to cancel and a screen that reads the stored state. Test by killing the worker at each step.

**Follow-ups**

- How do you move running jobs to a new version?

**Red flags**

- A long sleep inside a request handler.

</details>

## Practise

**Exercise.** Change `runDurable` to write down each step's name and key before its effect, and to refuse to continue when the name at a position differs.

**Expected result.** After inserting a new first step into the workflow, resuming an old run stops with a clear error and performs nothing, even if a step had been cut off half way.
