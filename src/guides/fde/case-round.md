---
title: "The case round: a vague problem, a plan you can defend"
description: "Turn a customer's vague ask into a measured, small first step, with the arithmetic and the risks said out loud."
order: 5
checked: 2026-12-28
sources:
  - name: "Google SRE Workbook: Non-Abstract Large System Design"
    url: https://sre.google/workbook/non-abstract-design/
  - name: "Anthropic job post, Forward Deployed Engineer"
    url: https://job-boards.greenhouse.io/anthropic/jobs/5391021008
  - name: "OpenAI interview guide"
    url: https://openai.com/interview-guide/
related:
  - fde/discovery-and-scoping
  - fde/the-role-and-the-interview-loop
  - ai/latency-and-cost
---

## In brief

A case round gives you one sentence, such as "our support team is drowning, can AI help?", and watches what you do with it. A good answer asks before it builds, names how success is measured and ends on something small enough to try next week.

## How it works

Forward deployed job posts ask for this skill at work. Anthropic's asks for strong communication to run discovery with customers. Say the steps as you go, so the interviewer can redirect you.

1. Restate the problem and ask who feels it, how often and what they do today.
2. Agree one measure of success and how you would read it now, before any change.
3. Ask what data exists, who owns it and what you may not do with it.
4. Do the arithmetic on volume and cost, out loud, with round numbers.
5. Propose the smallest slice that could prove or disprove the idea.
6. Name what would make you stop.

OpenAI's interview guide says it wants insight into how you consider and solve problems. Google's workbook on system design asks of each design whether it is possible, whether it can be better, whether it is feasible and whether it survives failure. The same four questions work on a customer plan.

Put the arithmetic in code so you can change one input and look again. Save this as `estimate.mjs`.

```js
// Rough volume and model cost for a support assistant. All inputs are yours to question.
export function estimate({ ticketsPerDay, callsPerTicket, peakShare, tokensIn, tokensOut, priceIn, priceOut }) {
  const calls = ticketsPerDay * callsPerTicket;
  const peakPerSecond = (calls * peakShare) / 3600; // the busiest hour
  const perDay = (calls * (tokensIn * priceIn + tokensOut * priceOut)) / 1_000_000;
  return { calls, peakPerSecond: Number(peakPerSecond.toFixed(2)), perDay: Number(perDay.toFixed(2)) };
}
```

Save this as `estimate-check.mjs`:

```js
import { estimate } from './estimate.mjs';

// Prices per million tokens are made up, so the arithmetic is easy to follow.
const base = { ticketsPerDay: 2000, callsPerTicket: 3, peakShare: 0.2, tokensIn: 4000, tokensOut: 500, priceIn: 2, priceOut: 10 };
console.log(estimate(base));
console.log(estimate({ ...base, tokensIn: 40000 }));
```

It prints:

```text
{ calls: 6000, peakPerSecond: 0.33, perDay: 78 }
{ calls: 6000, peakPerSecond: 0.33, perDay: 510 }
```

The second line is the point. Sending ten times more context changed the cost several times over and left the request rate alone. Say which input you are least sure of.

## Where it breaks in production

### Solving before asking

A design appears in the first minute, for a problem nobody described.

### No baseline

Nobody measured today, so nobody can say whether the pilot helped.

### The data is not yours to use

The plan needs tickets that hold personal or contract bound text. Ask about access and rules early.

### Everything at once

A six month plan cannot be checked for six months. Cut it until one result is days away.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Narrow slice, one team | Fast and measurable | May not show the harder cases |
| Broad pilot | Finds more problems | Slow, and failure is hard to read |
| Draft for a person to send | Safe to learn with | Saves less time |
| Automatic reply | Saves more | A wrong answer reaches a customer |

## Interview questions

### What is the first thing you ask? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Who has the problem and what they do today, with one recent example walked through step by step.

**Follow-ups**

- What if the person in the room does not do the work?

**Red flags**

- Opening with a model or a framework.

</details>

### The customer wants a chatbot. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Treat it as a proposed answer. Find the job behind it, compare it with simpler fixes such as better search or a form, and agree a measure that any of them can be judged by.

**Follow-ups**

- They insist on the chatbot. Now what?

**Red flags**

- Refusing, or agreeing without a measure.

</details>

### Your estimate says the plan costs ten times the budget. Walk me through it. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Check the largest term first, then change the design: less context, a smaller model for the easy share, caching, or doing fewer tickets. Say what each costs in quality and how you would measure that before promising a number.

**Follow-ups**

- Which of your inputs would you verify first, and how?

**Red flags**

- Trusting one estimate to two decimal places.

</details>

## Practise

**Exercise.** A clinic says its staff spend the morning rebooking missed appointments. In ten minutes, write your questions, one measure, the first slice and a stop condition. Then add a `cachedShare` input to `estimate` and a price for cached input.

**Expected result.** A half page a stranger could act on, and a cost that falls as `cachedShare` rises while the request rate stays the same.
