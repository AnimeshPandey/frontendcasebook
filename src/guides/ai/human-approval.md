---
title: "Human approval: make the yes mean one exact action"
description: "Pause an agent for a person, bind the answer to what they saw and refuse anything changed, stale or repeated."
order: 18
checked: 2026-12-27
sources:
  - name: "AG-UI: Interrupts"
    url: https://docs.ag-ui.com/concepts/interrupts
  - name: "Model Context Protocol: Elicitation"
    url: https://modelcontextprotocol.io/specification/2026-07-28/client/elicitation
related:
  - ai/tool-use
  - ai/prompt-injection
  - backend/idempotency-keys
---

## In brief

An agent is about to refund money or delete records and asks first. The hard part is what the answer is attached to. It should allow one exact action, once, for a short time.

## How it works

The agent proposes, the server stores the proposal, the screen shows it and the person answers. The server then runs what it stored, not what the model or the browser sends back.

Save this as `approvals.mjs`:

```js
import { randomUUID } from 'node:crypto';

// A yes is tied to one stored action, one person, one use and a time limit.
export function createApprovals({ ttlMs = 60_000, now = Date.now } = {}) {
  const pending = new Map();
  return {
    ask(user, action) {
      const id = randomUUID();
      pending.set(id, { user, action: structuredClone(action), expires: now() + ttlMs });
      return { id, show: structuredClone(action) };
    },
    async answer(user, id, approved, run) {
      const item = pending.get(id);
      if (!item || item.user !== user) return 'unknown request';
      pending.delete(id); // one answer only, decided before anything runs
      if (now() >= item.expires) return 'expired';
      if (approved !== true) return 'declined'; // the string "false" is not a yes
      await run(item.action, id);
      return 'done';
    },
  };
}
```

Save this as `approvals-check.mjs`:

```js
import { createApprovals } from './approvals.mjs';

let clock = 0;
const approvals = createApprovals({ now: () => clock });
const paid = [];
const run = async (action) => paid.push(`${action.order}:${action.amount}`);

const action = { tool: 'refund', order: 'A7', amount: 20 };
const { id, show } = approvals.ask('ana', action);
action.amount = 2000; // the agent changes its mind after asking
show.amount = 2000; // or the screen is tampered with
console.log(await approvals.answer('ben', id, true, run));
console.log(await approvals.answer('ana', id, true, run));
console.log(await approvals.answer('ana', id, true, run));
const late = approvals.ask('ana', action);
clock = 60_000;
console.log(await approvals.answer('ana', late.id, true, run));
console.log(paid.join(' '));
```

It prints:

```text
unknown request
done
unknown request
expired
A7:20
```

The `id` is passed to `run` so it can be used as an idempotency key with the payment service. This sample forgets a request once it is answered. A real system keeps it in a database, marks it used in a single atomic step and records the outcome, so that a retry after a timeout can read what happened.

Protocols carry the question for you. AG-UI ends a run with an interrupt and resumes with a new one, and allows an expiry time. MCP's elicitation lets a server ask the user, who can accept, decline or cancel, and forbids using a form to ask for secrets.

## Where it breaks in production

### The summary is not the action

The screen says "tidy up old files" and the call deletes a folder. Show the real target and amount, built by your code from the stored arguments.

### Approval fatigue

Twenty prompts an hour are clicked without reading. Ask only for actions that are costly or hard to undo, and make safe things undoable.

### It runs twice

The reply is lost and the request retried. Keep the request and its outcome, and use its id as the idempotency key.

### The world moved

The order was cancelled while the request waited. Check permission and state again at the moment of acting.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Ask every time | Control | Fatigue and slowness |
| Ask above a limit | Fewer prompts | Many small actions slip under it |
| Undo window instead | Fast | Only for reversible things |
| Two people for big actions | Safety | Waiting |

## Interview questions

### Where must the approval be checked? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** On the server that performs the action. A button in the browser only collects the answer.

**Follow-ups**

- What can a user change in the request?

**Red flags**

- A flag in the request body saying it was approved.

</details>

### The agent asks to send an email. What do you store? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The exact recipients, subject, body and attachments, who was asked, when it expires and whether it was used. Sending reads from that record.

**Follow-ups**

- The user edits the draft before approving. What changes?

**Red flags**

- Storing a description and letting the model write the email again.

</details>

### Design approvals for long running work. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Persist the run and the request, notify through a channel the person watches, expire with a defined outcome, resume by a new run that loads state, re-check permissions and facts, act with an idempotency key and keep an audit record of who approved what.

**Follow-ups**

- Who may approve when the requester is away?

**Red flags**

- Keeping a connection or a process waiting.

</details>

## Practise

**Exercise.** Let the person lower the amount before approving, and refuse a higher one.

**Expected result.** Approving with 15 pays 15. Approving with 25 is refused, and so is anything that is not a positive number. In every case the request cannot be used again.
