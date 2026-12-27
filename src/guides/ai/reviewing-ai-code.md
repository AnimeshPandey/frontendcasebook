---
title: Reviewing code an AI wrote
description: "A review round on a generated change: code that reads well, returns nothing and lets anyone download anyone's invoices."
order: 13
checked: 2026-12-27
sources:
  - name: "Google engineering practices: What to look for in a code review"
    url: https://google.github.io/eng-practices/review/reviewer/looking-for.html
  - name: "Spracklen and others: package hallucinations by code generating LLMs"
    url: https://arxiv.org/abs/2406.10279
  - name: "OWASP: CSV injection"
    url: https://owasp.org/www-community/attacks/CSV_Injection
related:
  - ai/tool-use
  - ai/evals
  - ai/prompt-injection
---

## In brief

Generated code is fluent. Names are sensible, the shape looks familiar and the mistakes hide where a reader skims. Review it for what it does, not how it reads. The person who merges it owns it.

## How it works

Read in this order: what was asked, what the code does with bad input, who may call it, what it assumes and whether a test would fail if it were broken. Google's review guide asks the last one directly: will the tests fail when the code is broken?

Here is a change to review. The request was "let a user download their invoices as CSV". Save this as `export.mjs` and find the problems before reading on.

```js
export async function exportInvoices(db, userId, params) {
  let rows = [];
  params.ids.forEach(async (id) => {
    const invoice = await db.getInvoice(id);
    rows.push(`${invoice.number},${invoice.customer},${invoice.total}`);
  });
  return rows.join('\n');
}
```

Save this as `export-check.mjs`:

```js
import { exportInvoices } from './export.mjs';

const invoices = {
  1: { owner: 'asha', number: 'A-1', customer: 'Rao, Asha', total: 40 },
  2: { owner: 'ben', number: 'B-7', customer: '=HYPERLINK("http://x.example")', total: 90 },
};
const db = { getInvoice: async (id) => invoices[id] };

const out = await exportInvoices(db, 'asha', { ids: [1, 2] });
console.log(JSON.stringify(out));
```

It prints:

```text
""
```

The file is empty, because `forEach` does not wait for an `async` callback. An id that does not exist is worse: the callback throws where nothing can catch it, and Node stops the process by default. A reviewer who fixes only the loop has made it worse: now Asha receives Ben's invoice. The function takes `userId` and never uses it. A comma in a name shifts the columns, a value starting with `=`, `+`, `-` or `@` can run as a formula in a spreadsheet, and nothing limits how many ids arrive.

A version that holds up asks the database for this user's invoices only, caps the number of ids, quotes every field, neutralises formula starts and says what happens to an id that is missing or not yours. OWASP warns that Excel can undo the usual escaping after a file is saved and reopened, so treat that last part as a reduction of risk.

## Where it breaks in production

### The package does not exist

Models can name libraries that were never published. A study first published in 2024 tested 16 models on 576,000 code samples. Invented names made up at least 5.2% of the packages suggested by commercial models and 21.7% of those from open models. Someone can register such a name. Check that a new dependency exists, is the one you mean and is maintained.

### The tests agree with the bug

Tests written in the same pass share its assumptions. Write the expected result yourself, or break the code on purpose and watch a test fail.

### The diff is too large to read

Ask for small changes with one purpose. A change nobody can review is a change nobody reviewed.

### Old habits come back

A model may use an API that has been replaced or a default that is unsafe. Check anything that matters against current documentation.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Read every line | Catches what tests miss | Slow on large changes |
| Trust tests and types | Fast | Blind to missing checks and wrong requirements |
| A second model reviews | A fresh pass that is cheap | It can share the blind spot |
| Smaller requests | Reviewable changes | More rounds |

## Interview questions

### The code passes every test. What do you still check? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** That it does what was asked, what happens with empty and hostile input, who is allowed to call it, and whether the tests would fail if it were broken.

**Follow-ups**

- How do you find a missing permission check?

**Red flags**

- ‘It is green, so it is fine.’

</details>

### Review the export function above. Where do you start? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Start with access. The user id is unused, so fixing the loop would leak other people’s invoices. Then the empty result and the crash on an unknown id, then CSV quoting and formulas, then limits. Say which block the merge and why.

**Follow-ups**

- Which test do you write first?

**Red flags**

- Commenting on style before the data leak.

</details>

### Half your team's code is now generated. What do you change? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep one named owner per change, keep changes small, make permission and data rules checks that run, review new dependencies, and track escaped defects so the rules follow what actually breaks.

**Follow-ups**

- How would you know review quality is falling?

**Red flags**

- Counting lines shipped as the measure.

</details>

## Practise

**Exercise.** Rewrite `exportInvoices` and write tests for it. Give Asha a second invoice whose customer name has a comma, a quote and a formula start. Ask for it with another user's id, a missing id and, separately, 10,000 ids.

**Expected result.** Asha gets only her own rows. Ben's invoice never appears, not even as an error that confirms it exists. Each row reads correctly in a CSV parser, no cell starts a formula and too many ids are refused before the database is asked.
