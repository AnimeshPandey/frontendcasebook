---
title: "Estimate what the AI feature will cost"
description: "Work out a monthly bill a customer can check: tokens per request, caching that helps or hurts, output length, retries and what changes the number most."
order: 22
checked: 2026-12-28
sources:
  - name: "Claude API: pricing"
    url: https://platform.claude.com/docs/en/about-claude/pricing
  - name: "Claude API: prompt caching"
    url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
related:
  - ai/latency-and-cost
  - ai/context-and-caching
  - ai/batch-processing
  - fde/discovery-and-scoping
---

## In brief

A customer will ask what it costs before they ask how it works. Give a number with its assumptions in view, so they can change one and see the effect. The arithmetic is simple. The assumptions are the work.

## How it works

- **Measure a request.** Count input and output tokens on real examples with the model you plan to use.
- **Split the input** into the part every request shares and the part that is new.
- **Price each kind.** Output usually costs more per token than input. Cache writes and reads are priced against the input price: on Claude a 5 minute write is 1.25 times, and a read is between 0.025 and 0.1 times depending on the model.
- **Multiply by real volume,** peak and average, including retries and the calls an agent makes per task.
- **Show the levers:** shorter output, caching, a smaller model for easy cases, batch for what can wait.
- **Add what is not tokens:** embeddings, storage, logs, people reviewing.
- **Compare with the value,** such as cost per resolved ticket.

Save this as `cost.mjs`.

```js
// Monthly cost of one AI feature. The prices are made up: put in your provider's current ones.
const price = { input: 2, output: 10 }; // dollars per million tokens
const cacheRead = 0.1; //  times the input price
const cacheWrite = 1.25; // times the input price

// hitRate null means no caching at all.
function monthly({ requests, shared, fresh, output, hitRate = null, retries = 0 }) {
  const sharedWeight = hitRate === null ? 1 : hitRate * cacheRead + (1 - hitRate) * cacheWrite;
  const dollars = (shared * sharedWeight + fresh) * price.input + output * price.output;
  return (requests * (1 + retries) * dollars) / 1_000_000;
}

const base = { requests: 300_000, shared: 6000, fresh: 800, output: 500 };
const show = (label, change) => console.log(label.padEnd(30), `$${monthly({ ...base, ...change }).toFixed(0)}`);
show('no caching', {});
show('cache, 90% hits', { hitRate: 0.9 });
show('cache, 0% hits', { hitRate: 0 });
show('90% hits, answers twice as long', { hitRate: 0.9, output: 1000 });
show('90% hits, 10% retried', { hitRate: 0.9, retries: 0.1 });
```

It prints:

```text
no caching                     $5580
cache, 90% hits                $2754
cache, 0% hits                 $6480
90% hits, answers twice as long $4254
90% hits, 10% retried          $3029
```



## Where it breaks in production

- **Caching that never hits** costs more than no caching, because every request pays for a write.
- **A prompt below the minimum size** is processed without caching and returns no error. Check the usage fields.
- **A cache that expires between requests** in a quiet tool.
- **Answers that grow** after a prompt change.
- **Agent loops,** where one task is many calls with a growing history.
- **Prices copied into a document** and never checked again.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| One number | Easy to approve | Wrong in ways nobody can see |
| A range with assumptions | Honest, adjustable | More to explain |
| Measure in a pilot | Real token counts | You must build first |
| Set a hard budget | No surprise bill | The feature stops or degrades |

## Interview questions

### Estimate the monthly cost of this assistant. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** State requests per month, input and output tokens per request and the price of each, compute, then add retries and the non token costs. Say which assumption moves the total most and how you would measure it.

**Follow-ups**

- What if answers double?
- What can you move to batch?

**Red flags**

- A figure with no assumptions
- Ignoring output tokens

</details>

### The bill is three times your estimate. Where do you look? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Compare assumptions with logged usage: tokens per request, cache hit rate, retries, calls per task and volume. One user or one loop often explains it. Then add limits and an alert on spend.

**Follow-ups**

- What do you log per request?
- How do you stop a runaway agent?

**Red flags**

- Switching model before looking
- No usage logs

</details>

### Does caching always save money? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. A write costs more than plain input, so it pays off only when later requests read it before it expires. Work out the hit rate where it breaks even and measure the real one.

**Follow-ups**

- What is the break even here?
- What lowers the hit rate?

**Red flags**

- Saying yes
- Not knowing writes are priced

</details>

## Practise

**Exercise.** In `cost.mjs`, change `fresh: 800` to `fresh: 8000`.

**Expected result.** The lines become $9900, $7074, $10800, $8574 and $7781. Uncached input now dominates, so caching saves a much smaller share.
