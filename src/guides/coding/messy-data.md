---
title: Coding with messy data
description: Parsing a bad CSV export, deciding what to reject, keeping one row per person and writing it back out safely.
order: 4
checked: 2026-12-27
sources:
  - name: "RFC 4180: CSV"
    url: https://www.rfc-editor.org/rfc/rfc4180.html
  - name: "RFC 5321: SMTP (case of the mailbox name)"
    url: https://www.rfc-editor.org/rfc/rfc5321.html
  - name: "OWASP: CSV injection"
    url: https://community.owasp.org/attacks/CSV_Injection
related:
  - fde/connecting-customer-systems
  - coding/sql-round
---

## In brief

This round hands you a file that is wrong in small ways and asks for something useful from it. The interviewer watches whether you look at the data first, state your rules, keep count of what you drop and test the odd cases.

## How it works

Work in this order: look at a sample, write down the questions, parse, check each row, decide what a duplicate is, report. Every input row ends up in exactly one of kept, duplicate or rejected, and the numbers add up.

Save this as `clean.mjs`. In real work use a maintained CSV library; writing the parser here shows what one has to handle.

```js
// Turn a messy export into one row per customer, and say what was thrown away.
export function parseCsv(text) {
  const rows = [[]];
  let field = '';
  let quoted = false;
  const input = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') {
        // only a separator may follow, or one stray quote can swallow whole rows
        if (![undefined, ',', '\n', '\r'].includes(input[i + 1])) throw new Error('text after a closing quote');
        quoted = false;
      } else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === ',') { rows.at(-1).push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++;
      rows.at(-1).push(field); field = ''; rows.push([]);
    } else field += c;
  }
  if (quoted) throw new Error('a quoted field never closes');
  if (field !== '' || rows.at(-1).length || input.endsWith('"')) rows.at(-1).push(field);
  if (rows.at(-1).length === 0) rows.pop(); // the file ended with a line break
  return rows;
}

// Right shape is not enough: 2026-02-30 is not a day.
const isDay = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

export function clean(text) {
  const [header, ...rows] = parseCsv(text);
  if (!header) throw new Error('the file is empty');
  const names = header.map((h) => h.trim().toLowerCase());
  for (const need of ['name', 'email', 'updated']) {
    if (!names.includes(need)) throw new Error(`missing column: ${need}`);
  }
  const kept = new Map();
  const rejected = [];
  let read = 0;
  rows.forEach((row, index) => {
    if (row.length === 1 && row[0] === '') return; // a blank line
    read += 1;
    const line = index + 2; // the record number, with the header as 1
    if (row.length !== names.length) return rejected.push({ line, reason: `${row.length} fields, expected ${names.length}` });
    const r = Object.fromEntries(names.map((n, i) => [n, row[i].trim()]));
    const email = r.email.toLowerCase();
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) return rejected.push({ line, reason: 'no email' });
    if (!isDay(r.updated)) return rejected.push({ line, reason: `"${r.updated}" is not a date written YYYY-MM-DD` });
    const earlier = kept.get(email);
    if (!earlier || r.updated > earlier.updated) kept.set(email, { ...r, email });
  });
  return { read, customers: [...kept.values()], rejected, duplicates: read - rejected.length - kept.size };
}
```

Save this as `clean-check.mjs`:

```js
import { clean } from './clean.mjs';

const file = '\uFEFFName,Email,Updated\r\n"Rao, Asha",asha@example.com,2026-03-01\r\n"Asha ""A"" Rao",ASHA@example.com,2026-05-09\r\nBen,ben@example.com,04/05/2026\r\nChi,,2026-01-01\r\nDee,dee@example.com\r\n"Eve\nSmith",eve@example.com,2026-02-02\r\n';
const out = clean(file);
console.log(out.read, 'read,', out.customers.length, 'kept,', out.duplicates, 'duplicate,', out.rejected.length, 'rejected');
for (const c of out.customers) console.log(' ', JSON.stringify(c.name), c.updated);
for (const r of out.rejected) console.log('  record', r.line, r.reason);
```

It prints:

```text
6 read, 2 kept, 1 duplicate, 3 rejected
  "Asha \"A\" Rao" 2026-05-09
  "Eve\nSmith" 2026-02-02
  record 4 "04/05/2026" is not a date written YYYY-MM-DD
  record 5 no email
  record 6 2 fields, expected 3
```

The file has a byte order mark, Windows line endings, a comma inside quotes, a doubled quote and a line break inside a name. Splitting on newlines and commas breaks on the last three.

Some rules in the code are choices, so say them aloud. `04/05/2026` is rejected, because it is April in one country and May in another. Email addresses are compared in lower case, although RFC 5321 says the part before `@` is case sensitive, because treating two spellings as two people is usually the worse mistake. When two rows carry the same date the first one wins, and spaces around a value are removed.

The parser also refuses a file with text after a closing quote. Without that rule, one stray quote can fold several customers into a single name while the counts still add up.

## Where it breaks in production

### The file does not fit in memory

This version holds everything. For large files read a stream and keep only the key, the date and the record number for each person, then read the file a second time to write the winning rows. Or load it into a database and let that remove duplicates.

### The encoding is wrong

In Node, reading a file saved in another encoding as UTF-8 gives broken names and no error. `new TextDecoder('utf-8', { fatal: true })` raises one instead. Ask what produced the file and check a few non English names.

### Writing it back out

A spreadsheet treats a cell that starts with `=`, `+`, `-`, `@` and a few others as a formula. A customer name can then run one. OWASP describes the characters and why prefixing is not a complete defence.

### Silent loss

A script that skips bad rows and prints success loses data. Keep the rejects with their record number and reason, and give them back.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Reject doubtful rows | The kept data is trustworthy | Someone has to fix the rejects |
| Guess and convert | More rows go through | A wrong guess is invisible |
| Latest row wins | Simple | An older row may have been the correct one |
| Stop on the first bad row | Nothing partial is loaded | One typo blocks a million rows |

## Interview questions

### Why not split each line on commas? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A field in quotes may hold a comma, a quote or a line break. Use a CSV parser and check the field count.

**Follow-ups**

- How do you tell the header from data?

**Red flags**

- Adding special cases to `split` one by one.

</details>

### How do you decide two rows are the same customer? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ask which field is meant to be unique and whether it is. Normalise it, pick which row wins and why, and list the duplicates so the customer can look. Matching on names is a suggestion for a person to confirm, not a merge.

**Follow-ups**

- Two different people share one address. Now what?

**Red flags**

- Merging on name similarity with no review.

</details>

### This import now runs every night. What changes? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Make it repeatable: the same file twice changes nothing. Add a stable external id, a staging table, limits on how much may change in one run, a report to a named owner and a way back.

**Follow-ups**

- Tomorrow the file is empty. What happens?

**Red flags**

- Deleting everything missing from the file, with no limit.

</details>

## Practise

**Exercise.** Write `toCsv(rows)` that quotes every field, doubles quotes inside it and puts `'` before a value that starts like a formula: `=`, `+`, `-`, `@`, a tab, a line break or a full width form of the first four. Read the result back with `parseCsv`.

**Expected result.** Commas, quotes and line breaks come back unchanged. `=1+1` comes back as `'=1+1`. A phone number that starts with `+` gains a `'` too, so say what that does to the person who needs the plain number.
