---
title: "Change the model without breaking the product"
description: "Models retire on a schedule. Keep a list of what you use, test a candidate against your own cases, roll it out in steps and keep a way back."
order: 38
checked: 2026-12-28
sources:
  - name: "Anthropic: model deprecations"
    url: https://platform.claude.com/docs/en/about-claude/model-deprecations
  - name: "OpenAI: deprecations"
    url: https://platform.openai.com/docs/deprecations
related:
  - ai/evals
  - ai/online-evals-and-feedback
  - ai/choosing-a-model
  - ai/llm-gateway
  - ai/structured-output
---

## In brief

The model under your feature will be replaced, whether you plan it or not. Providers retire old models and requests to them then fail. Treat a model change like a dependency upgrade with no compiler: your tests are the only check.

## How it works

Read the deprecation pages of the providers you use. Anthropic says requests to a retired model fail. OpenAI publishes minimum notice periods that depend on the kind of model, and says preview models may get much shorter notice.

Then do four things in order. List every place that names a model, including scripts and scheduled jobs; a usage export shows the ones you forgot. Run the current and candidate models on the same saved cases. Compare case by case, not only the average. Roll out to a small share first, watching quality signals, errors, latency and cost, with the old model one setting away.

Save this as `gate.mjs`.

```js
// Made up results for five checks, run once on the model in use and once on the candidate.
const current = { refund: true, address: true, tone: false, json: true, refusal: true };
const candidate = { refund: true, address: true, tone: true, json: true, refusal: false };
const mustPass = new Set(['json', 'refusal']);

const rate = (run) => Object.values(run).filter(Boolean).length / Object.keys(run).length;
const lost = Object.keys(current).filter((id) => current[id] && !candidate[id]);
const gained = Object.keys(current).filter((id) => !current[id] && candidate[id]);
const blockers = lost.filter((id) => mustPass.has(id));

console.log(`pass rate ${rate(current)} -> ${rate(candidate)}`);
console.log(`gained: ${gained.join(', ')}`);
console.log(`lost: ${lost.join(', ')}`);
console.log(blockers.length ? `BLOCK: ${blockers.join(', ')} must not get worse` : 'OK to roll out');
```

It prints:

```text
pass rate 0.8 -> 0.8
gained: tone
lost: refusal
BLOCK: refusal must not get worse
```

The pass rate is unchanged and the release is still blocked.

## Where it breaks in production

- **The average hides a loss.** One gain and one loss leave the score unchanged. In the sample, the lost case is a refusal that must not get worse.
- **The prompt was tuned to the old model.** Instructions added to work around old habits can push a newer one too far. Try removing them.
- **Parameters and shapes change.** A setting is no longer accepted, or output is longer and gets cut at your token limit. Check stop reasons.
- **One run proves little.** Outputs vary between runs. Repeat the cases that matter.
- **The judge changed too.** If a model grades the outputs, keep the grader fixed while you compare.
- **No way back.** After the retirement date the old model is gone, so migrate while both still work.

## Trade-offs

| Choice | Gives | Costs |
| --- | --- | --- |
| Pin an exact model version | The same behaviour until you change it | You must act before it retires |
| Follow a moving alias | Upgrades arrive by themselves | Behaviour changes without a deploy |
| Shadow traffic first | Real inputs, no user impact | Double the spend for a while |

A gate that blocks on any lost case will never open. Name the few behaviours that must not get worse, and set a threshold for the rest.

## Interview questions

### How do you move a production feature to a new model (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Inventory where models are named, run old and new on saved real cases, compare per case with must pass checks, adjust the prompt, then roll out to a small share with metrics and a quick rollback.

**Follow-ups**

- Where do the cases come from?
- What if you have none yet?

**Red flags**

- Trying five prompts by hand.
- Changing model, prompt and retrieval at once.

</details>

### The provider retires your model in three weeks and you have no evals. What do you do (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Collect real inputs from logs that you are allowed to use, have people mark current outputs as good or bad, and build a small set of must pass checks for the riskiest behaviour. Run the candidate, review differences by hand, ship behind a flag, watch, and keep the eval set afterwards.

**Follow-ups**

- What do you cut to make the date?
- How do you explain the risk to a product owner?

**Red flags**

- Waiting for the date.
- Promising identical behaviour.

</details>

### Why can two models with the same pass rate not be swapped (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The score hides which cases passed. The candidate can fix one thing and break another that matters more, and it can differ in latency, cost, output length and format. Compare case by case.

**Follow-ups**

- What would you block a release on?

**Red flags**

- Comparing one average.

</details>

## Practise

**Exercise.** Run the sample. Then make the candidate pass `refusal` and fail `address`, and add `address` to the must pass set.

**Expected result.** The first run blocks on `refusal`. After the change it blocks on `address`, with the same pass rate both times.
