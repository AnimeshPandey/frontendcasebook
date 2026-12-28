---
title: "Fine-tune, retrieve or prompt"
description: "The usual order is a prompt, then retrieval or tools for facts, and tuning last for behaviour. Learn to tell from failed cases which one you need."
order: 27
checked: 2026-12-28
sources:
  - name: "Google Cloud: tuning Gemini models"
    url: https://docs.cloud.google.com/gemini/platform/models/capabilities/tuning
  - name: "OpenAI: deprecations, self-serve fine-tuning"
    url: https://developers.openai.com/api/docs/deprecations
  - name: "Anthropic: contextual retrieval"
    url: https://www.anthropic.com/research/contextual-retrieval
  - name: "Lewis and others: retrieval augmented generation"
    url: https://arxiv.org/abs/2005.11401
  - name: "Hu and others: LoRA"
    url: https://arxiv.org/abs/2106.09685
related:
  - ai/rag-pipeline
  - ai/evals
  - ai/structured-output
  - ai/context-and-caching
---

## In brief

A prompt changes the instructions. Retrieval changes what the model can read. Tuning changes the model. Facts that change belong in retrieval or a tool. Tuning is for behaviour that you can show in examples and cannot get well or cheaply from a prompt. Read the failures before choosing.

## How it works

- **Prompt first.** Instructions and a few examples. Google's tuning page also says to start with prompting and tune if it is still needed.
- **Retrieve.** Find the relevant text when the request arrives and put it in the prompt. If all your material is under about 200,000 tokens, roughly 500 pages, Anthropic suggests putting the whole of it in the prompt instead, with prompt caching.
- **Call a tool.** For a value that lives in a system, such as an order status, ask the system.
- **Tune.** Train on examples. Supervised tuning uses inputs with the wanted outputs. Preference tuning uses better and worse pairs. LoRA is a method that freezes the original weights and trains small added matrices.
- **Check that you can.** OpenAI's self-serve fine-tuning API and dashboard tab shut down on 15 December 2026. Models already tuned there answer until their base model is shut down. Keep your training and evaluation data so you can do the work again somewhere else.

Save this as `triage.mjs`.

```js
const fixes = {
  'missing fact': 'retrieval or a tool',
  'out of date fact': 'retrieval or a tool',
  'wrong shape': 'structured output',
  'ignored an instruction': 'a clearer prompt, then examples in it',
  'right rules, wrong style': 'examples in the prompt, then tuning',
};

// Labels a person gave to failed cases in an evaluation run. Made up for this example.
const failures = [
  'out of date fact', 'missing fact', 'wrong shape', 'missing fact',
  'right rules, wrong style', 'missing fact', 'ignored an instruction',
];

const counts = new Map();
for (const label of failures) counts.set(fixes[label], (counts.get(fixes[label]) ?? 0) + 1);
for (const [fix, count] of [...counts].sort((a, b) => b[1] - a[1])) console.log(`${count} of ${failures.length}: ${fix}`);
```

It prints:

```text
4 of 7: retrieval or a tool
1 of 7: structured output
1 of 7: examples in the prompt, then tuning
1 of 7: a clearer prompt, then examples in it
```

Four of the seven failures are about facts, so tuning would not be the first thing to try. The labels here are made up to show the method.

## Where it breaks in production

- **Tuning for missing facts.** The model sounds sure and is out of date the day a price changes.
- **Blaming the model for retrieval.** If the right passage never arrived, no model could use it. Measure retrieval on its own.
- **Examples unlike real input.** Google's page says tuning data should match the prompts, format and context seen in production.
- **The base model is retired.** On a hosted service the tuned model goes with it.
- **Personal data in examples.** It is hard to remove from weights. Leave it out of the training set.
- **No evaluation set.** Without one you cannot tell whether tuning helped or only changed the tone.

## Trade-offs

| Approach | Fixes | Time to change | Watch for |
|---|---|---|---|
| Prompt | Unclear instructions, format | Minutes | Long prompts cost on every call |
| Retrieval | Facts in documents, citations | As documents are indexed | Permissions and poor matches |
| Tool call | Live values and actions | As the system changes | Errors and access control |
| Tuning | Consistent style or a narrow task, shorter prompts | A training run and an evaluation | Data work, retired base models |

## Interview questions

### What is retrieval augmented generation? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Before answering, the program searches a set of documents and puts the passages it finds into the prompt, so the answer can rest on them and cite them.

**Follow-ups**

- What if nothing relevant is found?

**Red flags**

- Saying the model learns the documents.

</details>

### The bot quotes last year's prices. Do you tune it? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** No. Prices change, so read them from the system or the current price list at request time. Tuning would freeze another set of prices into the model.

**Follow-ups**

- The price list is a PDF.
- How do you test it?

**Red flags**

- Retraining every time prices change.

</details>

### When is tuning the right answer? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The task is narrow and stable, there are many good examples, prompting has been tried and measured, and the failures are about behaviour. It can also let a shorter prompt or a smaller model do the job, which saves cost and time.

**Follow-ups**

- How many examples?
- What if the provider retires the base model?

**Red flags**

- Tuning before there is any evaluation.

</details>

### A customer says: train the model on our documents. What do you answer? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what they need. Answers with sources, respecting who may see what, and current to today all point to retrieval. Explain that tuning gives none of those reliably. Offer a two week test on their real questions.

**Follow-ups**

- They insist on a private model.

**Red flags**

- Agreeing because they used the word train.
- Arguing about terms instead of asking what they want.

</details>

## Practise

**Exercise.** Take 30 failed or weak answers from a model feature you use, or write 30 questions and grade the answers. Give each failure one cause and run them through `triage.mjs`.

**Expected result.** A ranked list of fixes. For the first one you can name a change and how you will measure whether it worked.
