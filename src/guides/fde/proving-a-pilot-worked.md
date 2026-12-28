---
title: "Prove that a pilot worked"
description: "Agree the measure before you start, take a baseline, watch for a changed mix of work and pair speed with quality."
order: 18
checked: 2026-12-28
sources:
  - name: "Google Research: measuring user experience on a large scale"
    url: https://research.google/pubs/measuring-the-user-experience-on-a-large-scale-user-centered-metrics-for-web-applications/
  - name: "Google SRE book: service level objectives"
    url: https://sre.google/sre-book/service-level-objectives/
related:
  - fde/pilot-to-production
  - fde/discovery-and-scoping
  - ai/online-evals-and-feedback
  - ai/evals
  - fde/demos-and-explaining
---

## In brief

A pilot without a measure ends in opinions. Before building, write down what should change, by how much, for whom, how you will count it and what result would make you stop. Get the person who holds the budget to agree.

## How it works

Start from the goal and work down. Google's HEART work maps product goals to signals and then to metrics, which stops you measuring only what is easy.

Take a baseline before the change, using the same definition you will use after. Report the spread and not only the average: the Google SRE book recommends percentiles because an average hides the slow tail.

Then ask what else changed. A different mix of work, keener volunteers, a quiet season or a new process can move the number without any help from you.

Save this as `pilot.mjs`.

```js
// Made up handling times in minutes. The mix of tickets changed during the pilot.
const before = { password: { tickets: 50, minutes: 10 }, billing: { tickets: 50, minutes: 40 } };
const after = { password: { tickets: 80, minutes: 11 }, billing: { tickets: 20, minutes: 44 } };

const total = (period) => Object.values(period).reduce((n, k) => n + k.tickets, 0);
const average = (period) =>
  Object.values(period).reduce((sum, k) => sum + k.tickets * k.minutes, 0) / total(period);
// The same times, weighted by the mix that existed before the pilot.
const atOldMix = (period) =>
  Object.entries(period).reduce((sum, [kind, k]) => sum + before[kind].tickets * k.minutes, 0) / total(before);

console.log(`all tickets  ${average(before)} -> ${average(after)}`);
for (const kind of Object.keys(before)) console.log(`${kind.padEnd(12)} ${before[kind].minutes} -> ${after[kind].minutes}`);
console.log(`at old mix   ${atOldMix(before)} -> ${atOldMix(after)}`);
```

It prints:

```text
all tickets  25 -> 17.6
password     10 -> 11
billing      40 -> 44
at old mix   25 -> 27.5
```

The first line looks like a success. The other three show that nothing got faster.

## Where it breaks in production

- **The mix shifted.** The sample shows an average 30% better while each kind of ticket got slower.
- **Volunteers only.** The keen team would have improved anyway. Compare with a similar group.
- **Speed without quality.** Tickets close faster and reopen more often. Pair every speed measure with a quality one.
- **No baseline.** Memory supplies it, generously.
- **The definition moved.** "Resolved" meant something else after the tool arrived.
- **A small sample.** Twelve tickets cannot show a small change. Say how sure you are.

## Trade-offs

| Design | Gives | Costs |
| --- | --- | --- |
| Before and after | Easy to set up | Anything else that changed is counted as yours |
| Two similar teams | Separates season and mix better | Needs a willing control group |
| Random assignment of tickets or users | The strongest evidence | Sometimes not practical or fair |

Use the strongest design the customer will accept, and say what it cannot rule out.

## Interview questions

### Your customer says the assistant made support 30% faster. How do you check it before repeating it (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check the definition and the baseline, split by ticket type and team, compare the mix between periods, look at reopen and escalation rates, and find a group without the tool. Report what holds.

**Follow-ups**

- What if it falls apart?

**Red flags**

- Putting the number on a slide.
- Only looking at the average.

</details>

### How do you set success criteria in the first week (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what decision the pilot should inform and who makes it, choose one main measure and a guard measure, record how each is counted, take the baseline, and write the thresholds down.

**Follow-ups**

- Who must agree?

**Red flags**

- Usage as the only goal.

</details>

### The pilot missed its target but users love it. What do you tell the sponsor (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say it missed, show what did improve and what evidence there is, separate what users say from what was measured, give the likely reason and a bounded next test with a new threshold, and include stopping as an option.

**Follow-ups**

- What would make you recommend stopping?

**Red flags**

- Choosing a new measure after seeing the results without saying so.

</details>

## Practise

**Exercise.** Run the sample. Then change the after mix to 50 and 50 without changing any times.

**Expected result.** The all tickets line becomes `25 -> 27.5`, the same as the old mix line. The apparent gain came from the mix alone.
