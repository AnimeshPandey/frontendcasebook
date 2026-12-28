---
title: "Profile the customer data first"
description: "Check an export before building on it: empties, duplicates, hidden near duplicates, impossible dates, number formats and what to ask about them."
order: 20
checked: 2026-12-28
sources:
  - name: "PostgreSQL: pg_stats"
    url: https://www.postgresql.org/docs/current/view-pg-stats.html
  - name: "RFC 4180: CSV"
    url: https://www.rfc-editor.org/rfc/rfc4180.html
related:
  - fde/data-migration
  - fde/connecting-customer-systems
  - fde/prototype-in-days
  - coding/messy-data
---

## In brief

The description of a customer's data and the data itself rarely match. Spend the first hour measuring what is there. Each surprise is cheaper as a question in week one than as a bug in front of users.

## How it works

- **Count before reading.** Rows, columns, and for each column how many are empty and how many distinct.
- **Check the key.** Is the thing called an ID unique?
- **Normalise and count again.** Trim spaces and lower case, then look for duplicates that were hidden.
- **Test each type.** Real dates in one format, plain numbers, allowed values.
- **Look at the edges.** The smallest, largest, longest and newest values.
- **Ask the database.** PostgreSQL keeps estimates per column, such as the share of nulls and the most common values, visible in `pg_stats`.
- **Write down questions,** with a count and an example for each, and send them to the person who owns the data.

Save this as `profile.mjs`.

```js
// A first look at a customer's export. Every row here is made up.
const rows = [
  { id: '1001', email: 'ana@example.com', joined: '2025-03-04', spend: '120.50' },
  { id: '1002', email: 'BO@example.com ', joined: '04/03/2025', spend: '80' },
  { id: '1003', email: 'bo@example.com', joined: '2025-02-30', spend: '' },
  { id: '1003', email: '', joined: '2025-05-20', spend: '-5' },
  { id: '1005', email: 'cy@example.com', joined: '', spend: '1,200' },
];

const isoDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // Node rolls a day that does not exist into the next month, so compare the text back.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};
const repeats = (values) => values.length - new Set(values).size;

for (const column of Object.keys(rows[0])) {
  const values = rows.map((r) => r[column]);
  const filled = values.filter((v) => v !== '');
  console.log(`${column.padEnd(7)} empty ${values.length - filled.length}, repeated ${repeats(filled)}`);
}
const emails = rows.map((r) => r.email.trim().toLowerCase()).filter(Boolean);
console.log('repeated emails after trimming and lower casing:', repeats(emails));
console.log('dates not real YYYY-MM-DD:', rows.map((r) => r.joined).filter((d) => d && !isoDate(d)).join(', '));
console.log('spend that is not a plain number:', rows.map((r) => r.spend).filter((s) => s && !/^-?\d+(\.\d+)?$/.test(s)).join('; '));
console.log('rows with negative spend:', rows.filter((r) => Number(r.spend) < 0).map((r) => r.id).join(', '));
```

It prints:

```text
id      empty 0, repeated 1
email   empty 1, repeated 0
joined  empty 1, repeated 0
spend   empty 1, repeated 0
repeated emails after trimming and lower casing: 1
dates not real YYYY-MM-DD: 04/03/2025, 2025-02-30
spend that is not a plain number: 1,200
rows with negative spend: 1003
```



## Where it breaks in production

- **A date that rolls over.** Node turns 30 February into a day in March without complaint. Other JavaScript engines may differ, which is its own surprise.
- **Day and month swapped.** `04/03/2025` is two different days.
- **A comma in a number.** `1,200` becomes `NaN`, or splits a CSV field that was not quoted.
- **CSV split on commas.** Quoted fields can hold commas and line breaks, so use a parser.
- **A sample that is too clean** because someone exported the first hundred rows.
- **Personal data on your laptop** that you did not need to copy.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Profile everything | No surprises later | Time, and access to all of it |
| Profile a sample | Fast | Rare problems stay hidden |
| Clean silently | The demo works | Wrong answers that nobody can explain |
| Reject bad rows with reasons | The customer can fix the source | Fewer rows at first |

## Interview questions

### A customer sends a CSV and wants a prototype on Friday. What do you do first? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Profile it: row count, key uniqueness, empties, types and a few extremes. Send back a short list of questions with examples. Build on the parts that are sound and say which rows are excluded and why.

**Follow-ups**

- Which problem would block you?
- What do you do if nobody answers?

**Red flags**

- Loading it straight into the app
- Fixing values by guesswork

</details>

### Two records may be the same customer. How do you decide? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask what identifies a customer in their business. Normalise the obvious differences, match on strong keys first, and send uncertain pairs to a person. Keep the original rows and record every merge so it can be undone.

**Follow-ups**

- What does a wrong merge cost?
- How do you measure your matching?

**Red flags**

- Merging on name alone
- Deleting the originals

</details>

### How do you stop the same problems returning next month? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Turn the profile into checks that run on every load, fail or quarantine with a reason, and report counts to the data owner. Agree who fixes what at the source.

**Follow-ups**

- Which checks should stop the load?
- Who gets the alert?

**Red flags**

- A one off cleaning script
- No owner

</details>

## Practise

**Exercise.** In `profile.mjs`, delete ` && date.toISOString().startsWith(value)`.

**Expected result.** `2025-02-30` disappears from the list of bad dates, because Node reads it as 2 March. Only `04/03/2025` is still reported.
