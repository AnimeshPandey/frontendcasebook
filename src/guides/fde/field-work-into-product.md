---
title: "From field work to product"
description: "Turn what you built by hand at one customer into something the next one gets for free, without forcing every odd request into the product."
order: 15
checked: 2026-12-28
sources:
  - name: "Anthropic: Forward Deployed Engineer job post"
    url: https://job-boards.greenhouse.io/anthropic/jobs/5302966008
  - name: "OpenAI: Forward Deployed Engineer job post"
    url: https://jobs.ashbyhq.com/openai/967f94aa-1706-4dba-ac89-bfbc2c38b688
related:
  - fde/pilot-to-production
  - fde/design-doc-review
  - fde/project-deep-dive
---

## In brief

Both Anthropic and OpenAI list this in the job: Anthropic asks you to codify repeatable deployment patterns and contribute insights back to product and engineering, and OpenAI to codify working patterns into tools, playbooks or building blocks and share field feedback. The skill is telling a pattern from one customer's habit.

## How it works

- **Write it down while it is fresh.** What they needed, what you built, what you would change.
- **Count customers, not requests.** One loud customer is one data point.
- **Name the need, not the feature.** "A person checks before sending" covers more than "an approve button".
- **Climb in steps.** A note, then a snippet, then a shared module with an owner, then a product request with evidence.
- **Report failures too.** Where the model or the product fell short, with examples that others can rerun.

Run it with Node 22 or newer. Save this as `patterns.mjs`.

```js
// Made up field notes: what was built by hand, and for whom.
const notes = [
  { customer: 'harbour', need: 'ask a person before sending' },
  { customer: 'harbour', need: 'ask a person before sending' },
  { customer: 'quarry', need: 'ask a person before sending' },
  { customer: 'meadow', need: 'ask a person before sending' },
  { customer: 'meadow', need: 'read their old ticket export' },
  { customer: 'quarry', need: 'redact names in logs' },
  { customer: 'harbour', need: 'redact names in logs' },
];

const byNeed = Map.groupBy(notes, (note) => note.need);

for (const [need, rows] of byNeed) {
  const customers = new Set(rows.map((row) => row.customer)).size;
  const next = customers >= 3 ? 'propose to product' : customers === 2 ? 'write a shared module' : 'keep local';
  console.log(`${customers} of them: ${need} -> ${next}`);
}
```

It prints:

```text
3 of them: ask a person before sending -> propose to product
1 of them: read their old ticket export -> keep local
2 of them: redact names in logs -> write a shared module
```

Four requests for approval came from three customers, so it counts three. The export reader served one, so it stays where it is.

## Where it breaks in production

- **Copy and paste forks.** Five customers run five versions and a fix lands in one.
- **Too general too soon.** A framework built from one case fits only that case.
- **No owner.** A shared repository that nobody answers for goes stale.
- **Customer details leak.** Names, data and code that belong to a customer must not travel with the pattern. Check what the contract allows.
- **Feedback with no evidence.** "Customers want this" moves nothing. Say who, how often and what it cost.

## Trade-offs

| Where it lives | Gain | Cost |
|---|---|---|
| In the customer's code | Fast, fits them | Solved again next time |
| Playbook | Cheap to share | People must read and follow it |
| Shared module | One fix for all who use it | Someone must maintain it |
| In the product | Every customer gets it | Slow, and it has to suit them all |

## Interview questions

### Why not add each request to the product? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Every feature has to be maintained and can get in the way of others. Some needs belong to one customer.

**Follow-ups**

- How would you tell which?

**Red flags**

- Saying yes because the customer pays.

</details>

### You built the same thing for two customers. What now? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Compare what differed. Put the common part in a shared module with an owner, keep the differences as settings, and watch for a third before asking for product work.

**Follow-ups**

- The two need opposite defaults.

**Red flags**

- Copying the folder a third time.

</details>

### Write the case for a product change from field work. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The need in one line, which customers and how often, what you built by hand and its cost, examples, the smallest product change that would remove it and what stays custom.

**Follow-ups**

- Product says it is not on the roadmap.

**Red flags**

- A list of complaints.

</details>

### How do you run this for a team of ten field engineers? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** One place for field notes with a fixed shape, a regular review with product, an owner for each shared module, and a rule for retiring the ones nobody uses. Measure how much of each deployment is new work.

**Follow-ups**

- Engineers say they have no time to write.

**Red flags**

- A wiki with no review.

</details>

## Practise

**Exercise.** In `patterns.mjs`, count rows instead of customers (`const customers = rows.length;`) and add two more `harbour` lines for redacting names. Run it.

**Expected result.** Redaction jumps to "propose to product", although only two customers asked. Counting rows lets one customer decide.
