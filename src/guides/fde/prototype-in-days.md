---
title: "A prototype in days"
description: "What to build first when a customer gives you a week: test the riskiest assumption, fake the rest, agree the stop rule and say what will be thrown away."
order: 12
checked: 2026-12-28
sources:
  - name: "GOV.UK service manual: how the alpha phase works"
    url: https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works
  - name: "GOV.UK service manual: making prototypes"
    url: https://www.gov.uk/service-manual/design/making-prototypes
  - name: "OpenAI: Forward Deployed Engineer job post"
    url: https://jobs.ashbyhq.com/openai/967f94aa-1706-4dba-ac89-bfbc2c38b688
related:
  - fde/discovery-and-scoping
  - fde/pilot-to-production
  - ai/evals
---

## In brief

A prototype is there to answer a question before anyone pays for the full build. Pick the assumption that would sink the work if it were wrong, build only what tests it, and agree beforehand what result stops you. The UK government's guidance for its alpha phase says the same: test your riskiest assumptions, do not write production quality code and expect to throw it away. OpenAI's job post has these engineers own delivery from first prototype to stable production.

## How it works

- **Write the question.** "Can the model read their scanned claims well enough to draft a letter?" is a question. "Build an assistant" is not.
- **Rank what you do not know.** How likely it is to be wrong, what it costs if it is, and how fast you can find out.
- **Fake the rest.** A folder of files can stand in for an integration and a button can stand in for sign in, if neither is what you are testing.
- **Agree the bar first.** Which examples, what counts as correct, and who judges.
- **Show it early.** A rough thing on day two gets better answers than a polished one on day five.

Save this as `assumptions.mjs`.

```js
// Made up assumptions for an invented customer: a lender that wants claims letters drafted.
// cost and doubt run from 1 to 5. days is the time to get an answer.
const assumptions = [
  { id: 'model-reads-scans', doubt: 4, cost: 5, days: 1 },
  { id: 'we-get-system-access', doubt: 3, cost: 5, days: 3 },
  { id: 'users-trust-drafts', doubt: 3, cost: 4, days: 2 },
  { id: 'page-loads-fast', doubt: 1, cost: 2, days: 1 },
];

// First test what is likely wrong, expensive if wrong, and quick to check.
const score = (a) => (a.doubt * a.cost) / a.days;

for (const a of assumptions.toSorted((x, y) => score(y) - score(x))) {
  console.log(score(a).toFixed(1).padStart(4), a.id, `(${a.days} day)`);
}
```

It prints:

```text
20.0 model-reads-scans (1 day)
 6.0 users-trust-drafts (2 day)
 5.0 we-get-system-access (3 day)
 2.0 page-loads-fast (1 day)
```

Every number here is a made up judgement. The point is to write the judgements down where the customer can dispute them. The score orders what you test. Ask for access on the first day whatever it says.

## Where it breaks in production

- **Testing the easy part.** A good looking screen while nobody has tried the scanned pages.
- **Access that arrives late.** Getting data and accounts can take longer than the code. Ask on the first day.
- **Clean examples only.** Ask for the worst ones they have.
- **The prototype goes live.** It has no permissions, no logging and no tests. Say in writing that it is not for real use, and price the rebuild.
- **No stop rule.** Every result becomes "nearly there".

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Paper or clickable sketch | Hours, not days | Says nothing about whether the model or the data works |
| Script over real examples | Answers the hardest technical question | Nothing to try for users |
| Thin end to end slice | Shows the whole flow | Each part is shallow and can mislead |
| Build it properly | Less rework if it is right | Slow to learn that it is wrong |

## Interview questions

### Why not start with the user interface? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It is rarely the risk. If the model cannot read the documents or you cannot get the data, the screen does not matter.

**Follow-ups**

- When would the interface be the risk?

**Red flags**

- Saying design can wait for every project.

</details>

### You have five days. What do you do on day one? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Agree the question and the bar, get examples of real inputs, ask for access, and run the hardest step by hand once to see whether it can work at all.

**Follow-ups**

- No data arrives until day three.

**Red flags**

- Setting up infrastructure first.

</details>

### The demo goes well and they want to use it on Monday. What do you say? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say what it lacks in words they care about: who can see what, what happens when it is wrong, how they would know. Offer a small supervised pilot once access control and logging are in. Give a date and the work needed before wider use.

**Follow-ups**

- The sponsor insists.

**Red flags**

- Agreeing and fixing things as they break.

</details>

### How do you stop prototypes piling up and never shipping? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Each starts with an owner, a question, a bar and an end date, and someone who will take it further if it passes. Close the ones with no owner, and keep what was learned in one place.

**Follow-ups**

- A team keeps extending the date.

**Red flags**

- Judging the programme by the number of demos.

</details>

## Practise

**Exercise.** In `assumptions.mjs`, suppose the customer says access can be confirmed in one day, not three. Change it and predict the order.

**Expected result.** Access rises from 5.0 to 15.0 and becomes second. The score is a way to argue about order, not a measurement.
