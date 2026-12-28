---
title: "Evals in production and user feedback"
description: "What to measure after release: sampled grading, explicit and silent signals, small samples, turning failures into test cases."
order: 35
checked: 2026-12-28
sources:
  - name: "Claude docs: define success and build evaluations"
    url: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - name: "NIST handbook: confidence intervals for a proportion"
    url: https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
related:
  - ai/evals
  - ai/tracing-agent-runs
  - backend/experiment-assignment
  - backend/logs-metrics-traces
  - ai/output-guardrails
---

## In brief

Tests before release use the questions you thought of. Production brings the ones you did not. Sample real requests, grade them, watch what users do next, and turn each failure you confirm into a test.

## How it works

- **Record the run.** Input, retrieved text, tool calls, output, versions of prompt and model.
- **Explicit signals.** Thumbs and reports. Few people use them.
- **Silent signals.** A rephrased question, a retry, an undo, a handover to a person, a copied answer.
- **Sample and grade.** People or a model grade a sample against a short rubric. Check the model grader against people.
- **Feed the test set.** Each confirmed failure becomes a case, with the data allowed to be kept.
- **Compare fairly.** Change one thing, split traffic, and wait for enough answers.

Save this as `rate.mjs`.

```js
// A thumbs up rate from few answers says little. Wilson's interval shows how little.
function interval(good, total, z = 1.96) {
  const p = good / total;
  const centre = p + (z * z) / (2 * total);
  const spread = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  const under = 1 + (z * z) / total;
  return [(centre - spread) / under, (centre + spread) / under].map((x) => `${(x * 100).toFixed(0)}%`);
}

for (const [name, good, total] of [['old prompt', 850, 1000], ['new prompt', 9, 10], ['new prompt later', 900, 1000]]) {
  console.log(`${name}: ${good}/${total}, likely between ${interval(good, total).join(' and ')}`);
}
```

It prints:

```text
old prompt: 850/1000, likely between 83% and 87%
new prompt: 9/10, likely between 60% and 98%
new prompt later: 900/1000, likely between 88% and 92%
```

The interval is Wilson's, at about 95 percent. It assumes the answers are independent, which repeated questions from one user are not.

## Where it breaks in production

- **A rate from ten votes.** It can sit anywhere in a very wide range.
- **Only unhappy people vote.** The rate measures who votes as much as quality.
- **One average.** A new release can help common questions and break a rare, important one. Split by kind.
- **A silent model change.** Pin versions where you can, and record which one answered.
- **A grader that drifts.** Recheck it when its model changes.
- **Keeping everything.** Logs of prompts hold personal data.

## Trade-offs

| Signal | Gain | Cost |
|---|---|---|
| Thumbs | Cheap and direct | Sparse and biased |
| Behaviour | Covers everyone | Ambiguous, a retry can mean many things |
| Human grading | Most trusted | Slow and expensive |
| Model grading | Scales | Needs its own checks |

## Interview questions

### Your tests pass and users complain. Why might that be? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The tests do not look like the real questions. Sample production and add what fails.

**Follow-ups**

- How would you sample?

**Red flags**

- Saying users are wrong

</details>

### 9 of 10 thumbs up against 850 of 1000. Which is better? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** You cannot tell. Ten answers leave a range from about 60 to 98 percent, which contains the other rate.

**Follow-ups**

- How many would you want?

**Red flags**

- Comparing 90 with 85

</details>

### How do you use a model as a grader? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A narrow rubric, pass or fail where possible, examples, and a sample also graded by people to measure agreement. Keep the grader and its prompt versioned.

**Follow-ups**

- What if they disagree?

**Red flags**

- Trusting one overall score out of ten

</details>

### Design the loop from a complaint to a release. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Find the trace, label the failure, add a case, fix, run the whole set, release to a slice, watch the signals for that kind of question, then widen.

**Follow-ups**

- Who owns the labels?

**Red flags**

- Editing the prompt straight in production

</details>

## Practise

**Exercise.** In `rate.mjs`, change the last line to 90 of 100. Predict whether the range still overlaps 83% to 87%.

**Expected result.** It prints `likely between 83% and 94%`, which overlaps. Overlap is only a rough check. To decide, compute an interval for the difference, which here also includes zero.
