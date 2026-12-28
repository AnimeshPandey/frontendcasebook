---
title: "Choosing a model"
description: "Pick a model with your own evaluation set. Set the bar first, count critical failures apart from averages, then choose the cheapest that passes."
order: 28
checked: 2026-12-28
sources:
  - name: "Claude docs: choosing a model"
    url: https://platform.claude.com/docs/en/about-claude/models/choosing-a-model
  - name: "OpenAI: model optimization"
    url: https://developers.openai.com/api/docs/guides/model-optimization
related:
  - ai/evals
  - ai/latency-and-cost
  - ai/fine-tune-or-retrieve
  - ai/llm-gateway
---

## In brief

No list of benchmarks tells you which model fits your task. Build a small set of your own cases, say what passing means before you run it, and choose the cheapest model that passes. Run it again when the prompt or the model changes.

## How it works

- **The set.** Real inputs, including the awkward ones, each with a way to grade the answer.
- **The bar.** A pass rate, a number of critical failures you accept (often none) and a time limit.
- **Two ways to start.** Begin with a fast, cheap model and move up where it fails, or begin with a highly capable one and move down once you know what good looks like.
- **Settings before switching.** Some models have an effort setting that trades quality against speed and cost. Anthropic notes that tuning it often works better than changing model.
- **More than one.** A cheap model can take easy requests and pass hard ones up. That needs a rule for which is which, and its own evaluation.

Save this as `models.mjs`.

```js
// Results of one evaluation set on three models. All names and figures are made up.
const results = [
  { model: 'large', passed: 96, of: 100, critical: 0, seconds: 9, costPerThousand: 30 },
  { model: 'medium', passed: 93, of: 100, critical: 0, seconds: 4, costPerThousand: 9 },
  { model: 'small', passed: 95, of: 100, critical: 2, seconds: 2, costPerThousand: 2 },
];
const bar = { passRate: 0.9, critical: 0, seconds: 6 };

const good = results.filter((r) => r.passed / r.of >= bar.passRate && r.critical <= bar.critical && r.seconds <= bar.seconds);
const pick = good.sort((a, b) => a.costPerThousand - b.costPerThousand)[0];

for (const r of results) {
  const why = [r.passed / r.of < bar.passRate && 'too many failures', r.critical > bar.critical && 'critical failures', r.seconds > bar.seconds && 'too slow'].filter(Boolean);
  console.log(`${r.model}: ${why.join(', ') || 'meets the bar'}`);
}
console.log(`use: ${pick?.model ?? 'none, change the task or the bar'}`);
```

It prints:

```text
large: too slow
medium: meets the bar
small: critical failures
use: medium
```

The model names and figures are made up to show the method. The medium one is chosen although it does not have the best pass rate.

## Where it breaks in production

- **An average hides harm.** In the sample the small model passes 95 of 100 and fails the two cases that must never fail.
- **A set that is too easy.** Every model passes and the choice is made on price. Add the cases that went wrong in production.
- **Unclear cause.** First run the old prompt on the new model. Then tune it and measure again, so you know what each change did.
- **Ignoring retries.** A cheaper model that needs a second attempt may cost more. Count cost per task that succeeded.
- **Retirement.** Models are retired on a schedule. Keep the evaluation ready so that the next choice takes a day.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| One capable model for everything | Simple, strong on hard cases | Price and latency on easy ones |
| One small model | Cheap and fast | Fails where judgment is needed |
| Route by difficulty | Pay for strength only when needed | The router can be wrong, two things to evaluate |

## Interview questions

### Why not always use the biggest model? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It costs more and is often slower, and many tasks do not need it. The way to know is to test on your own cases.

**Follow-ups**

- When would you?

**Red flags**

- Saying bigger is always more accurate for your task.

</details>

### How do you choose between two models? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Run both on the same evaluation set, with the prompt and settings tuned for each. Compare pass rate, critical failures, time and cost per successful task. Repeat the runs, because results vary, and read the failures.

**Follow-ups**

- They score the same.

**Red flags**

- Trying a few prompts by hand.

</details>

### A new model is announced. Do you move? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Run the evaluation set. Move if it passes the bar and improves something that matters. Roll out behind a flag, watch live signals and keep the old one available while you can.

**Follow-ups**

- The new one is better on average and worse on one kind of case.

**Red flags**

- Switching the model name in production on release day.

</details>

### The bill is too high. Where do you look? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Cost per successful task, by feature. Then long prompts, missing prompt caching, retries, output length, and which requests could go to a cheaper model. Every change goes through the evaluation set.

**Follow-ups**

- Quality must not drop.

**Red flags**

- Moving everything to the cheapest model at once.

</details>

## Practise

**Exercise.** In `models.mjs`, set the time limit to 3 seconds. Predict the result before you run it.

**Expected result.** No model meets the bar. The large and medium ones are too slow and the small one has critical failures, so the task or the bar has to change.
