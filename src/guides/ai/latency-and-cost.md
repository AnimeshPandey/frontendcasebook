---
title: Latency and cost of model features
description: Where the time and money go in a model call, how to estimate both from the usage object and which levers are worth pulling.
order: 8
checked: 2026-12-27
sources:
  - name: "Claude docs: Prompt caching (pricing multipliers)"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
  - name: "Claude docs: Batch processing"
    url: https://platform.claude.com/docs/en/build-with-claude/batch-processing
  - name: "Claude docs: Pricing"
    url: https://platform.claude.com/docs/en/about-claude/pricing
related:
  - ai/context-and-caching
  - system-design/capacity-estimates
---

## In brief

A model call is billed by tokens in and tokens out, and its time grows mostly with the output. Before changing models, find out which of input, output, waiting or repeated calls is the problem.

## How it works

Every response has a `usage` object. Cost is each kind of token times its price. The prices and multipliers below are examples. Take the prices and the cache read rate for your model from the pricing page.

Save this as `cost.mjs`:

```js
// Cost of one request from its usage object. Prices are per million tokens and are examples.
const price = { input: 2, output: 10 };
const multiplier = { write5m: 1.25, write1h: 2, read: 0.1 };

function cost(usage, { write = multiplier.write5m, batch = false } = {}) {
  const input = usage.input_tokens + usage.cache_creation_input_tokens * write + usage.cache_read_input_tokens * multiplier.read;
  const total = (input * price.input + usage.output_tokens * price.output) / 1_000_000;
  return batch ? total / 2 : total;
}

const usage = (input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens) =>
  ({ input_tokens, cache_creation_input_tokens, cache_read_input_tokens, output_tokens });
console.log('no cache  ', cost(usage(20_500, 0, 0, 800)).toFixed(4));
console.log('first call', cost(usage(500, 20_000, 0, 800)).toFixed(4));
console.log('next call ', cost(usage(500, 0, 20_000, 800)).toFixed(4));

// How many calls before caching a prefix is cheaper than not caching it?
for (const [name, write] of [['5 minute', multiplier.write5m], ['1 hour', multiplier.write1h]]) {
  let calls = 1;
  while (write + (calls - 1) * multiplier.read >= calls) calls++;
  console.log(`${name} cache pays off from call ${calls}`);
}
```

```text
no cache   0.0490
first call 0.0590
next call  0.0130
5 minute cache pays off from call 2
1 hour cache pays off from call 3
```

The first cached call costs more than no cache at all. The second is far cheaper.

For work nobody is waiting on, the Message Batches API charges half. A batch holds up to 100,000 requests or 256 MB, most finish within an hour, one that has not finished in 24 hours expires, and results can be downloaded for 29 days after the batch is created.

For work somebody is waiting on, stream the answer. The total time is similar, but the first words arrive early, and the person can stop a wrong answer.

## Where it breaks in production

### The loop nobody counted

An agent that takes eight turns sends the growing conversation eight times. Cost per task, not per request, is the number to watch. Cap turns and tokens per task, and stop with a clear message.

### Retries multiply

A client retry, a library retry and a queue retry around one call can turn one failure into many calls, some of them paid. Retry in one place, with a limit.

### A cheaper model that costs more

If it fails more often, you pay for the retries and the human who fixes the result. Compare cost per successful task on your own examples.

### Averages

A mean latency of 2 seconds can hide one request in twenty taking 20. Track the high percentiles, and the time to the first token separately from the total.

## Trade-offs

| Lever | Saves | Costs |
|---|---|---|
| Shorter output | Time and money | May cut what the user needed |
| Prompt caching | Input cost and time on repeats | Write premium, order discipline |
| Smaller model for easy cases | Money and time | A router that can be wrong, two things to evaluate |
| Batch | Half the price | Results later |
| Answer cache of your own | The whole call | Stale or wrong user's answer if the key is wrong |

## Interview questions

### The feature feels slow. What do you measure? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Time to first token, total time, output tokens and how many model and tool calls one user action makes. Then stream, shorten the output or remove calls, depending on which dominates.

**Follow-ups**

- Which of those can the user see?

**Red flags**

- Switching model before measuring.

</details>

### Estimate the monthly cost of a support assistant. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State assumptions: conversations per month, turns each, input and output tokens per turn including the growing history, cache read share and prices. Multiply, then show which assumption moves the answer most, and say how you will measure it in the first week.

**Follow-ups**

- How does the estimate change with tool calls?

**Red flags**

- A single number with no assumptions.

</details>

### Cut the bill in half without making the product worse. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Get a baseline of cost per successful task and a test set. Then in order of safety: fix cache misses, trim unused context and tools, batch offline work, shorten outputs, and only then route easy cases to a smaller model, each step checked against the test set.

**Follow-ups**

- How do you prove it did not get worse?

**Red flags**

- Turning every lever at once.

</details>

## Practise

**Exercise.** Change `cost.mjs` to take a whole task: a list of turns where each turn's input includes all earlier turns. Compare 8 turns with and without caching.

**Expected result.** Without caching the input cost grows much faster than the number of turns. With caching, earlier turns are read at the lower rate and only the new part is written.
