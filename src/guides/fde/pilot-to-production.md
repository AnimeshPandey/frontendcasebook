---
title: From pilot to production
description: "Agreeing what success means before the pilot, why nine right out of ten proves little and what else has to be true before launch."
order: 10
checked: 2026-12-27
sources:
  - name: "NIST handbook: Confidence intervals for proportions"
    url: https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
  - name: "Claude docs: Define success criteria and build evaluations"
    url: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
  - name: "Google SRE book: Reliable product launches at scale"
    url: https://sre.google/sre-book/reliable-product-launches/
related:
  - fde/discovery-and-scoping
  - ai/evals
---

## In brief

A pilot that everyone liked can still be unready. Liking is not a measure, a few examples prove little and nobody has asked who fixes it at night. Write the exit conditions before the pilot starts.

## How it works

Agree a small set of numbers with the person who decides: quality on their own examples, time or money saved, cost per task and how often a person has to step in. Say what value passes and on how many cases.

Small samples are uncertain. The Wilson method, which the NIST handbook describes, gives a range for a pass rate. Save this as `gate.mjs`:

```js
// The range a pass rate can plausibly lie in, in percent, at about 95% confidence.
export function wilson(passed, total, z = 1.96) {
  const p = passed / total;
  const z2 = z * z;
  const centre = (p + z2 / (2 * total)) / (1 + z2 / total);
  const half = (z * Math.sqrt((p * (1 - p)) / total + z2 / (4 * total * total))) / (1 + z2 / total);
  return [centre - half, centre + half].map((x) => Math.min(1, Math.max(0, x)) * 100);
}

// needed is a percentage, such as 85. Compare before rounding.
export const verdict = (passed, total, needed) => {
  const [low, high] = wilson(passed, total);
  if (low >= needed) return 'pass';
  return high < needed ? 'fail' : 'not enough evidence';
};
```

Save this as `gate-check.mjs`:

```js
import { wilson, verdict } from './gate.mjs';

for (const [passed, total] of [[18, 20], [180, 200], [1800, 2000], [150, 200]]) {
  console.log(`${passed}/${total}`, `${wilson(passed, total).map(Math.round).join(' to ')}%`, verdict(passed, total, 85));
}
```

It prints:

```text
18/20 70 to 97% not enough evidence
180/200 85 to 93% pass
1800/2000 89 to 91% pass
150/200 69 to 80% fail
```

The first three are all 90%. Only the larger sets can say that the rate is at least 85%. This treats the cases as a fair sample of real work, so cases picked by hand can still mislead.

Quality is one gate. Also settle access and data handling, monitoring, a way to switch the feature off, support, cost at full volume and a named owner on their side.

## Where it breaks in production

### The pilot data was clean

Real volume brings the odd cases. Sample from live work, including the worst of it.

### Success was defined afterwards

People pick the number that looks good. Fix the measure, the value and the date in writing first.

### The sponsor leaves

If one person wants it and nobody owns it, it stops. Find the team that will run it and involve them early.

### Cost was never multiplied out

A task that is cheap once can be expensive at full volume. Measure per task and multiply by their real traffic.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Short pilot | Quick answer | Little evidence |
| Long pilot | More cases and more trust | Money and attention |
| Person checks every result | Safe start | Saves less, and people stop reading |
| Automatic for easy cases | Real saving | Needs a reliable way to tell which are easy |

## Interview questions

### What makes a good success criterion? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is specific, measurable on their own work, agreed before the pilot and tied to something they care about.

**Follow-ups**

- Give one for a support assistant.

**Red flags**

- ‘Users like it.’

</details>

### The customer says 9 of 10 test cases passed, so ship it. What do you say? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ten cases cannot separate a good system from an average one. Propose a larger sample of real cases with the hard kinds included, state the range you have now and offer a limited launch with review while it grows.

**Follow-ups**

- What would the limited launch look like?

**Red flags**

- Agreeing because the deadline is close.

</details>

### The pilot met its numbers and usage is near zero. What now? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Watch people do the work. Find where the tool sits outside their day, what they distrust and who loses by it. Change the workflow or the target, or recommend stopping, with the evidence.

**Follow-ups**

- How do you tell the sponsor it should stop?

**Red flags**

- More training sessions as the only plan.

</details>

## Practise

**Exercise.** Find how many cases a 90% pass rate needs before `verdict` says `pass` for a required 85%.

**Expected result.** A number you found by running the function, and one sentence on what it means for how long the pilot must run.
