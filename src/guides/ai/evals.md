---
title: "Evals: how to tell whether an AI feature got better"
description: "Build a test set from real failures, choose graders, check the judge against people, read small numbers honestly and gate releases on it."
order: 2
checked: 2026-12-28
sources:
  - name: "Anthropic, Demystifying evals for AI agents (January 2026)"
    url: https://www.anthropic.com/research/demystifying-evals-for-ai-agents
  - name: "Zheng and others, Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena"
    url: https://arxiv.org/abs/2306.05685
  - name: "Claude documentation, Define success criteria and build evaluations"
    url: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
cases: [evals-regression-golden, observability-trace-span-ui]
related: [ai/rag-pipeline]
book: [113-releasing-prompt-and-model-changes]
---

## In brief

An eval is a test for a system that does not give the same output twice. You collect inputs, decide what a good result is, run the system, and grade what came back. Without one, every change to a prompt or model is judged by whoever tried three questions last.

You know the shape from frontend testing: fixtures, assertions, a CI gate. Two things differ. Many assertions need judgment, so something or someone has to grade. And a single run proves little, so you count.

## How it works

1. **Collect tasks from real failures.** Anthropic's advice is that [20 to 50 tasks drawn from real failures](https://www.anthropic.com/research/demystifying-evals-for-ai-agents) is a good start.
2. **Write down what passing means** for each task, precisely enough that two people would agree.
3. **Grade with the cheapest thing that works.** Code first (exact match, a schema check, a row in the database), a model where the answer is prose, a person to check both.
4. **Grade the outcome.** An agent that says "your flight is booked" has passed only if the booking exists. Checking the exact sequence of tool calls tends to be brittle, because agents find other valid routes.
5. **Run several trials** where runs vary, and keep the transcripts.
6. **Keep two sets.** A capability set holds things the system cannot yet do well. A regression set holds things it must keep doing, and should pass almost always.

Save this as `evals.mjs`:

```js
// 95% Wilson interval for a pass rate: what a test set of this size can tell you.
export function wilson(passed, total, z = 1.96) {
  const p = passed / total;
  const scale = 1 + (z * z) / total;
  const centre = p + (z * z) / (2 * total);
  const spread = z * Math.sqrt((p * (1 - p)) / total + (z * z) / (4 * total * total));
  return [(centre - spread) / scale, (centre + spread) / scale];
}

// Test the judge against people. Each row says whether a person and the judge passed one answer.
export function judgeReport(rows) {
  const bad = rows.filter((r) => !r.human);
  const good = rows.filter((r) => r.human);
  return {
    agreement: rows.filter((r) => r.human === r.judge).length / rows.length,
    badCaught: bad.filter((r) => !r.judge).length / bad.length,
    goodRejected: good.filter((r) => !r.judge).length / good.length,
  };
}

// Compare two versions case by case. The total can stand still while cases swap places.
export function compare(before, after) {
  const ids = Object.keys({ ...before, ...after }); // a case that vanished counts too
  return {
    fixed: ids.filter((id) => after[id] && !before[id]),
    broke: ids.filter((id) => before[id] && !after[id]),
  };
}
```

And this as `demo.mjs`:

```js
import { wilson, judgeReport, compare } from './evals.mjs';

const range = (passed, total) => wilson(passed, total).map((x) => `${Math.round(x * 100)}%`).join(' to ');
console.log('9 of 10 passed:    ', range(9, 10));
console.log('90 of 100 passed:  ', range(90, 100));
console.log('900 of 1000 passed:', range(900, 1000));

// 90 good answers and 10 bad ones, and a judge that passes everything.
const rows = Array.from({ length: 100 }, (_, i) => ({ human: i >= 10, judge: true }));
console.log('lazy judge:', JSON.stringify(judgeReport(rows)));

const before = { refund: true, cancel: true, export: false, login: true };
const after = { refund: true, cancel: false, export: true, login: true };
console.log('same score, but:', JSON.stringify(compare(before, after)));
```

```text
9 of 10 passed:     60% to 98%
90 of 100 passed:   83% to 94%
900 of 1000 passed: 88% to 92%
lazy judge: {"agreement":0.9,"badCaught":0,"goodRejected":0}
same score, but: {"fixed":["export"],"broke":["cancel"]}
```

## Where it breaks in production

### The score is mostly noise

Nine out of ten is compatible with a true pass rate anywhere from about 60% to 98%. A move from 9 to 10 on that set tells you close to nothing. Large changes show up on small sets, which is why a few dozen tasks are enough at the start. Small improvements need many more.

### The judge agrees with you and catches nothing

The lazy judge above agrees with people 90% of the time and catches none of the bad answers, because most answers are good. Always report how many of the bad ones it catches, and how many good ones it rejects, on a sample that people graded.

A model judge can be good: in one study a strong judge matched human preferences [over 80% of the time, about as often as people matched each other](https://arxiv.org/abs/2306.05685). The same paper reports biases: a judge may prefer whichever answer came first, or the longer one. It also raises the possibility that a model favours its own answers, and says its data could not settle that. When comparing two answers, ask twice with the order swapped.

### The judge has to guess

Give it a way to say it cannot tell, a short rubric, and one dimension at a time. A single "rate this 1 to 10" hides which thing failed.

### The set stops looking like the users

Tasks written at launch describe launch. Add every real failure you fix, and remove tasks nobody would send any more.

### One run passes and the next fails

For something a customer relies on, the useful number is how often all of several tries succeed. With a 75% chance per try, three tries all pass [about 42% of the time](https://www.anthropic.com/research/demystifying-evals-for-ai-agents).

### An average hides the task that matters

A change can raise the pass rate and break the one thing that must never break. Mark those tasks as critical, run each several times and let a single failure block, whatever the average says. Save this as `gate.mjs`:

```js
// Five tries of each task, before and after a change. Critical tasks must pass every try.
const tasks = [
  { name: 'greeting', before: 5, after: 5 },
  { name: 'order status', before: 4, after: 5 },
  { name: 'opening hours', before: 3, after: 5 },
  { name: 'tone', before: 4, after: 5 },
  { name: 'no refund without approval', critical: true, before: 5, after: 4 },
];

const rate = (key) => Math.round((100 * tasks.reduce((sum, task) => sum + task[key], 0)) / (tasks.length * 5));
const blockers = tasks.filter((task) => task.critical && task.after < 5).map((task) => task.name);

console.log(`pass rate: ${rate('before')}% before, ${rate('after')}% after`);
console.log(`blocked by: ${blockers.join(', ') || 'nothing'}`);
```

It prints:

```text
pass rate: 84% before, 96% after
blocked by: no refund without approval
```

Keep the critical list short and agreed with whoever owns the risk. If everything is critical, one flaky task stops every release.

### Two runs of the same version disagree

Before reading a difference between two versions, run the current one twice. Tasks that change between those two runs are noise, and you should expect as much of it between versions. Run those tasks more times, or fix the task or its grader.

### Nobody reads the transcripts

A failing task may be a wrong answer or a wrong grader. Only the transcript says which.

## Trade-offs

| Grader | Good for | Weak at |
|---|---|---|
| Code | Exact outputs, schemas, database state, cost and turn limits | Anything with many right wordings |
| Model judge | Tone, completeness, support from a source | Needs calibration against people; costs a call each |
| Person | Setting the standard, checking the judge, new failure types | Slow, expensive, and people disagree |

| Gate | For | Against |
|---|---|---|
| Block release if any regression task fails | Simple and strict | One flaky task blocks everyone |
| Block if the pass rate drops by more than a margin | Tolerates noise | Hides swapped cases, so read the diff too |
| Critical tasks every try, the rest by a margin | Strict where it matters | Someone has to choose what is critical |
| Report only | No friction | Gets ignored |

## Interview questions

### What is an eval, and how is it different from a unit test? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A set of inputs with a definition of success and a way to grade. A unit test expects one exact result from deterministic code. An eval often accepts many wordings, may need a judge, and reports a rate over many cases and runs.

**Follow-ups**

- Which parts of an AI feature can still have ordinary unit tests?
- Where would your first ten cases come from?

**Red flags**

- "We test it by trying some prompts."
- Expecting an exact string from a model.

</details>

### Your judge passes 94% of answers. Is the feature good? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Unknown until the judge is checked. Take a sample, have people grade it, and measure how many bad answers the judge catches and how many good ones it rejects. Look at the base rate, the size of the set and whether the cases match real traffic.

**Follow-ups**

- How large a sample would you label?
- The judge and your experts disagree. Who is wrong?

**Red flags**

- Reporting agreement alone.
- Using the same prompt to generate and to grade, with no human check.

</details>

### A new model scores the same overall. Do you ship it? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Compare case by case. Read what broke and what was fixed, weigh them by what they cost a user, check the slices that matter (language, plan, long inputs), then latency and price. Roll out to a share of traffic with a way back.

**Follow-ups**

- One of the broken cases is a safety refusal. What now?
- How do you know the difference is not run to run variation?

**Red flags**

- Deciding from the average.
- No rollback.

</details>

### How would you set up evals for a whole company building on models? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A shared runner and result store, with each team owning its cases. Versioned prompts, models and datasets so any score can be reproduced. A required regression gate, optional capability suites, a sampled human review loop that calibrates judges, and production signals that feed new cases back.

**Follow-ups**

- What goes in the shared layer, and what must stay with teams?
- How do you handle customer data in test sets?

**Red flags**

- One company-wide quality score.
- Copying production data into a test set without permission or redaction.

</details>

## Practise

**Exercise.** Label twenty answers from any assistant yourself as pass or fail, then write a second grader (a rule in code, or a prompt) and run `judgeReport` on the pair. Before you run it, guess how many bad answers it will catch.

**Expected result.** A report with three numbers that you can defend, and a note of any label you would now change. If there are fewer than five bad answers in the twenty, `badCaught` moves in steps of 20 points or more, and with none it cannot be computed, so collect more failures before you trust it.
