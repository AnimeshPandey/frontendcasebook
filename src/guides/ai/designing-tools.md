---
title: "Designing tools for a model"
description: "Write tools a model can use well: names, descriptions, small answers, errors that say what to do, safe repeats and trying them on real tasks."
order: 46
checked: 2026-12-28
sources:
  - name: "Anthropic: writing tools for agents"
    url: https://www.anthropic.com/engineering/writing-tools-for-agents
  - name: "Model Context Protocol 2026-07-28: tools"
    url: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
related:
  - ai/tool-use
  - ai/mcp-server
  - ai/structured-output
---

## In brief

A tool is an interface whose user is a model. It reads the name, the description and the schema, and then reads your answer. Each of those decides what it does next.

## How it works

- **Offer few tools that match tasks,** not one per database table or endpoint.
- **Name them so they cannot be confused,** and group related ones with a shared prefix.
- **Describe when to use each** and what the arguments mean.
- **Return what is needed to act,** with a sensible default page and a hard cap, and say how much was left out.
- **Errors the model can act on.** In MCP, a failed run, including invalid input, comes back as a result with `isError` true. An unknown tool is a protocol error.
- **Expect repeats.** The MCP specification warns that a tool may have run even when the response was lost.
- **Measure with real tasks** before and after a change.

Save this as `tool.mjs`.

```js
// A tool as a model sees it: errors that say what to do, and answers that stay small.
const orders = Array.from({ length: 500 }, (_, i) => ({ id: `o-${i + 1}`, status: i % 7 === 0 ? 'late' : 'sent' }));
const statuses = ['late', 'sent'];

function listOrders({ status, limit = 5 }) {
  if (!statuses.includes(status)) {
    return { isError: true, text: `status must be one of: ${statuses.join(', ')}. You sent ${JSON.stringify(status)}.` };
  }
  const found = orders.filter((o) => o.status === status);
  const page = found.slice(0, Math.max(1, Math.min(limit, 20)));
  return { isError: false, text: `${page.map((o) => o.id).join(', ')} (${page.length} of ${found.length} ${status} orders)` };
}

console.log(listOrders({ status: 'delayed' }).text);
console.log(listOrders({ status: 'late' }).text);
console.log('characters when asked for 10000:', listOrders({ status: 'late', limit: 10000 }).text.length);
console.log('characters if every order were returned as JSON:', JSON.stringify(orders).length);
```

It prints:

```text
status must be one of: late, sent. You sent "delayed".
o-1, o-8, o-15, o-22, o-29 (5 of 72 late orders)
characters when asked for 10000: 144
characters if every order were returned as JSON: 15393
```



## Where it breaks in production

- **"Invalid request"** and the model guesses again and again.
- **A whole table returned,** filling the context and the bill.
- **Two tools that sound alike,** picked at random.
- **An argument that widens scope,** such as a user id the model chooses.
- **A repeated call** that charges twice.
- **Text from outside** returned as if it were instructions.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Many small tools | Precise control | More to choose from and more tokens |
| Few broader tools | Fewer steps | Harder to permission |
| Rich answers | Fewer follow ups | Context fills quickly |
| Schema for output | Checkable results | Less freedom to add detail |

## Interview questions

### You have 60 API endpoints. How do you expose them to an agent? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Start from the tasks users want done, offer a handful of tools that complete them, scope each to the signed in user, and test which ones the model picks. Do not wrap all 60.

**Follow-ups**

- How do you know a tool is confusing?
- What about rare tasks?

**Red flags**

- One tool per endpoint
- No testing

</details>

### What should a tool return when input is wrong? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A result marked as an error that names the bad field, the allowed values and what was received, without internal details, so the model can correct itself.

**Follow-ups**

- What about server faults?
- Should it retry?

**Red flags**

- A stack trace
- A bare code

</details>

### A tool sends email. What protects the user? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Authorisation from the session and never from arguments, approval showing the exact recipient and text, an idempotency key, rate limits and an audit record.

**Follow-ups**

- What if the response is lost?
- What if a document asks it to send?

**Red flags**

- Trusting the model's choice of recipient
- No approval

</details>

## Practise

**Exercise.** In `tool.mjs`, change `Math.max(1, Math.min(limit, 20))` to `limit`.

**Expected result.** Asked for 10000, the answer grows from 144 characters to 508. Here there are only 72 late orders. With a large store the cap is what protects the context.
