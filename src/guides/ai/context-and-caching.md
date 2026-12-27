---
title: Context and prompt caching
description: What fills a context window, how prompt caching charges, why a cache misses and how to order a request so that it hits.
order: 7
checked: 2026-12-27
sources:
  - name: "Claude docs: Changing tools or instructions with preserved thinking"
    url: https://platform.claude.com/docs/en/build-with-claude/preserved-thinking/change-tools-or-instructions
  - name: "Claude docs: Prompt caching"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - name: "Claude docs: Tool use with prompt caching"
    url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching
related:
  - ai/latency-and-cost
  - ai/rag-pipeline
---

## In brief

Every request carries the tool definitions, the system prompt and the conversation so far. You pay for all of it each time, and long inputs take longer. Prompt caching lets the API reuse a prefix it has already processed, but only when that prefix is identical. With the Claude API you turn it on with `cache_control`: once at the top level of the request, or on a block to set a breakpoint yourself.

## How it works

The cache follows the order `tools`, then `system`, then `messages`. A change at one level invalidates it and everything after it. So put what never changes first and what changes on every request last.

For the Claude API, at the time checked:

- A cache write costs 1.25 times the input price for the 5 minute lifetime, or 2 times for 1 hour.
- A cache read costs 0.1 times the input price on many models and less on some: 0.05 times on Opus 5.6 and Sonnet 5.6, and 0.025 times on Fable 5.2.
- The lifetime refreshes each time the entry is used.
- You can set up to 4 breakpoints. A breakpoint looks back at most 20 blocks for an earlier entry.
- A prefix shorter than the model's minimum is not cached. The minimum depends on the model, from 512 to 4,096 tokens in the documentation's table.

The response tells you what happened. `cache_creation_input_tokens` were written, `cache_read_input_tokens` were reused, and `input_tokens` counts only what came after the last breakpoint. The total input is the three added together.

Save this as `prefix.mjs`:

```js
import { createHash } from 'node:crypto';

// A cache hit needs the same bytes up to the breakpoint. Compare what you send.
const fingerprint = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 8);
const build = (question, system) => ({ tools: [{ name: 'search_orders' }], system, messages: [{ role: 'user', content: question }] });
const prefix = (request) => fingerprint([request.tools, request.system]);

const stable = 'You answer questions about orders.';
console.log('same prefix, new question:', prefix(build('a', stable)) === prefix(build('b', stable)));
console.log('time in the system prompt:', prefix(build('a', `${stable} Now: 10:00:01`)) === prefix(build('a', `${stable} Now: 10:00:02`)));
```

A new question leaves the prefix the same. A timestamp in the system prompt changes it. With a breakpoint after the timestamp, every new time writes a new entry and the system prompt is never read back.

## Where it breaks in production

### A cache that never hits

A time, a request id, a user's name or a list whose order changes is sitting before the breakpoint. Often nothing errors, and cost and latency are just higher than planned. It can also fail: on models such as Opus 5.6 and Sonnet 5.6, changing the system prompt, the tools or an earlier message and then sending back the earlier thinking blocks returns a 400 error. Watch the share of input read from cache and alert when it drops.

### A small change to a tool

Editing a tool's name, description or parameters invalidates the whole cache. Deploying a new description during busy hours means every conversation pays for a write again.

### Traffic too slow for the lifetime

With requests further apart than 5 minutes, a 5 minute entry expires unread and you pay the write premium for nothing.

### The window fills

A long agent session grows until old material crowds out the instructions or the request fails. Decide what to drop: old tool results first, then summarise older turns, and keep the facts the task needs somewhere you control. With the Claude API, use context editing to clear old tool results and compaction to summarise. If your own code cuts history on a model that keeps thinking, remove the thinking blocks after the cut too.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| 5 minute lifetime | Cheaper write, pays off from the second use | Expires between sparse requests |
| 1 hour lifetime | Survives gaps | Write costs 2 times, needs a third use |
| Summarise old turns | Smaller requests | Detail is lost and the prefix changes |
| Retrieve on demand | Only what is needed is sent | A search step that can miss |

## Interview questions

### What is a prompt cache hit? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The API has already processed this exact beginning of the request and reuses it, which is cheaper and faster. Any change before the breakpoint means a miss.

**Follow-ups**

- What order would you put the parts of a prompt in?

**Red flags**

- Thinking it caches answers to repeated questions.

</details>

### Caching is on and the bill went up. Why? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Writes cost more than plain input. If the prefix differs each time, or requests are further apart than the lifetime, you pay writes and get no reads. Look at the usage fields, then diff two consecutive requests byte for byte.

**Follow-ups**

- How would a test catch a timestamp creeping into the system prompt?

**Red flags**

- Assuming the provider's cache is broken.

</details>

### An agent's sessions run for hours. How do you manage context? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep a stable cached prefix, clear bulky tool results once used with the API's context editing, summarise at a threshold, and keep durable state such as the plan and decisions outside the window where it can be reread. Measure task success as well as tokens, because an aggressive cut can save money and break the work.

**Follow-ups**

- What must survive a summary?

**Red flags**

- Buying a larger window as the whole plan.

</details>

## Practise

**Exercise.** Extend `prefix.mjs` so it reports which part changed: tools, system or neither. Then add a tool whose parameters are built from an object with keys in a different order each time.

**Expected result.** The random key order changes the tools fingerprint although the meaning is the same. Sorting the keys before sending makes the two requests match again.
