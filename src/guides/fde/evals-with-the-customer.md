---
title: "Build an eval set with their experts"
description: "Turn a customer's judgement into an eval set: real examples, a written rubric, two graders, agreement beyond chance and what to do about disagreement."
order: 21
checked: 2026-12-28
sources:
  - name: "Claude API: define success criteria and build evaluations"
    url: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - name: "scikit-learn: cohen_kappa_score"
    url: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.cohen_kappa_score.html
related:
  - ai/evals
  - ai/online-evals-and-feedback
  - fde/proving-a-pilot-worked
  - fde/discovery-and-scoping
---

## In brief

"Is it good enough?" is the customer's question, and only their experts can answer it. Your job is to get that judgement written down as examples and grades that can be run again after every change.

## How it works

- **Agree what good means** in terms that can be measured, before building.
- **Collect real questions,** including the awkward and rare ones, not ones you made up to pass.
- **Write a short rubric** with an example of a pass and a fail for each rule.
- **Have two experts grade the same set** independently.
- **Measure agreement beyond chance.** Cohen's kappa is 1 for full agreement and about 0 for what chance alone would give.
- **Discuss every disagreement.** Most of them show that the rubric is unclear.
- **Grow the set from failures** found in use, and keep a part you never tune against.

Save this as `kappa.mjs`.

```js
// Two experts grade the same answers. How much do they agree beyond chance? The grades are made up.
function kappa(a, b) {
  const labels = [...new Set([...a, ...b])];
  const share = (list, label) => list.filter((x) => x === label).length / list.length;
  const observed = a.filter((x, i) => x === b[i]).length / a.length;
  const byChance = labels.reduce((sum, label) => sum + share(a, label) * share(b, label), 0);
  return byChance === 1 ? NaN : (observed - byChance) / (1 - byChance);
}

// g is a good answer, b is a bad one.
const show = (name, a, b) => {
  const agreed = [...a].filter((x, i) => x === b[i]).length;
  console.log(`${name.padEnd(18)} agreed on ${agreed} of ${a.length}, kappa ${kappa([...a], [...b]).toFixed(2)}`);
};

show('half good', 'ggggggggggbbbbbbbbbb', 'gggggggggbgbbbbbbbbb');
show('mostly good', 'ggggggggggggggggggbg', 'gggggggggggggggggggb');
show('one always says g', 'ggggggggggggggggggbb', 'gggggggggggggggggggg');
```

It prints:

```text
half good          agreed on 18 of 20, kappa 0.80
mostly good        agreed on 18 of 20, kappa -0.05
one always says g  agreed on 18 of 20, kappa 0.00
```



## Where it breaks in production

- **Raw agreement when one answer dominates.** In the sample, two graders agree on 18 of 20 and kappa is below zero: they never agreed on a bad one.
- **One expert only.** You are building their personal taste.
- **Graders who can see which model or version wrote the answer,** which can sway the grade.
- **An eval set the prompt was tuned on.**
- **Kappa with no variation,** which has no value.
- **Experts with no time.** Ask for short sessions with a small set, and show what their last session changed.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Experts grade | The judgement that counts | Scarce time |
| A model grades | Cheap and repeatable | Must be checked against the experts |
| Exact checks in code | Certain where they apply | Only for some properties |
| Balance the set | Kappa and failure rates become readable | It no longer matches real traffic |

## Interview questions

### The customer says the answers "feel wrong". What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask for examples and grade them together, naming what was wrong with each. Turn those reasons into a rubric and the examples into an eval set. Then changes can be judged by numbers both sides trust.

**Follow-ups**

- Who grades?
- What if they disagree?

**Red flags**

- Changing the prompt until one example looks right
- Arguing about the feeling

</details>

### Your two graders agree 90% of the time. Is that good? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It depends on how uneven the answers are. If nearly all are good, chance alone gives high agreement. Look at kappa and at the cases they disagreed on, and make sure the set holds enough bad answers to tell.

**Follow-ups**

- What does a kappa near zero mean?
- How would you change the set?

**Red flags**

- Quoting the percentage alone
- Not knowing chance agreement exists

</details>

### How do you use a model as a grader safely? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Give it the same rubric, compare its grades with the experts on a held out set, look at where it differs, and repeat when the grading model or rubric changes. Keep people on a sample.

**Follow-ups**

- What agreement would you require?
- What should a model never grade?

**Red flags**

- Trusting it because it sounds confident
- No comparison with people

</details>

## Practise

**Exercise.** In `kappa.mjs`, change the last line so that both graders say `g` twenty times.

**Expected result.** They agree on 20 of 20 and kappa prints `NaN`: with only one kind of answer there is nothing to measure.
