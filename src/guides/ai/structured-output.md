---
title: Structured output you can trust
description: Getting JSON from a model that matches a schema, what the schema does not guarantee and what to check before you act on it.
order: 6
checked: 2026-12-27
sources:
  - name: "Claude docs: Structured outputs"
    url: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
  - name: "Claude docs: Troubleshooting structured outputs"
    url: https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting
  - name: "Claude docs: Strict tool use"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
related:
  - ai/tool-use
  - ai/evals
---

## In brief

When code reads a model's answer, a missing field breaks the next step. Structured output makes the answer follow a JSON schema. It does not make the values true, and it can stop early. Check the stop reason, parse, then check the values your schema cannot express.

## How it works

With the Claude API you send a schema in `output_config.format` for the answer itself, or set `strict: true` on a tool so its inputs follow the tool's schema. Other providers have their own versions of the same idea. The rest of this guide uses Claude's documented behaviour.

Only the direct answer is constrained, not thinking or tool results. A new schema is compiled before the model runs, which can add latency for a large one. Changing the format invalidates the prompt cache for that conversation.

Save this as `read.mjs`. The responses are made up to show each path.

```js
// What to do with a structured response before trusting it.
function readOrder(response) {
  if (response.stop_reason !== 'end_turn') return { ok: false, why: `stopped: ${response.stop_reason}` };
  const text = response.content.find((block) => block.type === 'text')?.text;
  let order;
  try { order = JSON.parse(text); } catch { return { ok: false, why: 'not JSON' }; }
  if (typeof order !== 'object' || order === null) return { ok: false, why: 'not an object' };
  // the schema fixes the shape; these rules are ours to check
  if (!Number.isInteger(order.quantity) || order.quantity < 1 || order.quantity > 100) return { ok: false, why: 'quantity out of range' };
  if (order.note !== null && (typeof order.note !== 'string' || order.note.length > 200)) return { ok: false, why: 'note missing or too long' };
  return { ok: true, order };
}

const reply = (stop_reason, text) => ({ stop_reason, content: [{ type: 'text', text }] });
console.log(readOrder(reply('end_turn', '{"quantity":2,"note":null}')));
console.log(readOrder(reply('max_tokens', '{"quantity":2,"no')));
console.log(readOrder(reply('end_turn', '{"quantity":5000,"note":null}')));
console.log(readOrder(reply('refusal', 'I cannot help with that.')));
```

It accepts the first response. It refuses the other three and says why: cut off at the token limit, a quantity of 5,000, and a refusal.

## Where it breaks in production

### The answer is cut off

At `max_tokens` the JSON may be half written. Parse only when `stop_reason` is `end_turn`, or `tool_use` for a strict tool's input. Thinking tokens count toward the limit, so leave room.

### A refusal arrives in place of the data

With `stop_reason: "refusal"` the status is 200 and the text need not match the schema. Handle it as its own outcome.

### The schema was not enforced

On models later than Claude 5.5 the API can report `schema_enforcement_failed`. Discard that response and do not run its tool calls.

### Values the schema cannot hold

The documentation says string lengths and some keywords are not enforced. Ranges, lengths and cross field rules belong in your code.

### The model invents a missing value

A required string with nothing to put in it may get a made up value. On Claude 5.5 and earlier, an `enum` value can also come back with different capitals, so compare without them or check in your code. Allow `null` when the input may not contain the value, and treat `null` as "ask the person".

## Trade-offs

| Approach | Good at | Watch for |
|---|---|---|
| Ask for JSON in the prompt | Quick trials | Broken JSON and extra prose |
| Schema on the answer | Data your code reads | Early stops, values still need checks |
| Strict tool use | Actions with arguments | Run tools only at `tool_use` |
| Parse and retry | Any provider | Cost and latency of retries, a limit is needed |

## Interview questions

### The model sometimes returns invalid JSON. What do you do? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Use the provider's schema enforcement, then still check the stop reason, parse inside error handling and validate values. Decide what the user sees when it fails.

**Follow-ups**

- What does a cut off answer look like?
- How many times would you retry?

**Red flags**

- Fixing the JSON with string replacements.

</details>

### A schema says quantity is an integer. Is that enough? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. Type is not range. Check limits, permissions and that referenced things exist, the same as for any request from outside. The model's output is untrusted input.

**Follow-ups**

- Where do these checks live when three services use the output?

**Red flags**

- Passing the value straight to a payment or a delete.

</details>

### How do you change the schema of a live extraction pipeline? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Version the schema, run the old and new on a fixed set of real inputs, compare field by field, and roll out behind a switch. Count nulls and rejects in production, since a change in the prompt or model moves them before anyone complains.

**Follow-ups**

- What goes in the fixed set?

**Red flags**

- Changing the schema and reading a few examples by hand.

</details>

## Practise

**Exercise.** Add a `currency` field to `readOrder` that may only be `"INR"` or `"EUR"`, and a rule that an order above quantity 50 needs a note. Write one made up response for each way it can fail.

**Expected result.** Each bad response returns `ok: false` with a reason that names the rule. A response with any stop reason other than `end_turn` is never parsed.
