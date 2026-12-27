---
title: Connecting to a customer's systems
description: The ways in, how to copy data without losing rows, and why a file import must say what it rejected.
order: 3
checked: 2026-12-27
sources:
  - name: "RFC 4180: Common Format and MIME Type for CSV Files"
    url: https://www.rfc-editor.org/rfc/rfc4180.html
  - name: "RFC 6749: OAuth 2.0 (the client credentials grant)"
    url: https://www.rfc-editor.org/rfc/rfc6749.html#section-4.4
  - name: "RFC 9700: Best Current Practice for OAuth 2.0 Security"
    url: https://www.rfc-editor.org/rfc/rfc9700.html
  - name: "RFC 7644: System for Cross-domain Identity Management: Protocol"
    url: https://www.rfc-editor.org/rfc/rfc7644.html
cases: []
book:
  - 47-api-styles-and-bff
related:
  - backend/webhooks-and-outbox
  - backend/api-design
  - fde/discovery-and-scoping
---

## In brief

The model or the screen is often the quick part of a forward deployed project. The slow part is getting the customer's data, correctly, again and again, from systems built for other purposes. You need to know the usual ways in, which questions to ask before writing anything, and how to notice when rows go missing.

## How it works

| Way in | Typical use | Ask first |
|---|---|---|
| Their HTTP API | Read and write records | Rate limits, pagination, how deletes show up |
| Webhooks from them | Learn of changes quickly | Signing, retries, how to backfill a gap |
| SCIM (RFC 7644) | Users and groups from their identity provider | Which system is the source of truth, how leavers are removed |
| Files over SFTP or object storage | Nightly exports from older systems | Who produces the file, its encoding, and what happens when it is late |
| Read replica or change capture | Large or frequent data | Permission to touch the database, and who is told when the schema changes |

**Signing in as a program.** For server to server access with no person present, OAuth 2.0 has the client credentials grant: your service proves who it is and receives an access token. RFC 6749 allows it only for confidential clients, meaning software that can keep a secret, so never from a browser. Ask for the narrowest scopes, one credential per environment, and a way to rotate without downtime.

**Copying without gaps.** A first load takes everything. After that you ask for what changed since a saved point. A row written by a slow transaction can appear with an earlier time than rows you have already read, so ask again from a little before the saved point and make the write an upsert, so repeats are harmless. Polling by update time never shows deletes: ask how they are reported, or compare full lists on a schedule.

**Files.** CSV looks trivial and is not. RFC 4180 is informational and says there is no formal specification, so every producer has its own habits. This importer follows its quoting rules and then refuses anything it would have to guess about.

```js
export function parseCsv(input) {
  const text = input.replace(/^\uFEFF/, ''); // a byte order mark would become part of the first header
  const rows = [[]];
  let field = '';
  let quoted = false;
  let closed = false; // just after a closing quote, only a comma or a line end may follow
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
      continue;
    }
    if (closed && c !== ',' && c !== '\n' && c !== '\r') throw new Error(`text after a closing quote in row ${rows.length}`);
    closed = false;
    if (c === '"') {
      if (field !== '') throw new Error(`a stray quote in row ${rows.length}`);
      quoted = true;
    } else if (c === ',') { rows.at(-1).push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.at(-1).push(field);
      rows.push([]);
      field = '';
    } else field += c;
  }
  if (quoted) throw new Error('the file ends inside a quoted field');
  if (field !== '' || closed || rows.at(-1).length) rows.at(-1).push(field);
  else rows.pop();
  return rows;
}

const isDate = (s) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const date = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(s);
};

export function load(text) {
  const [header, ...records] = parseCsv(text);
  if (header?.join() !== 'id,customer,amount,due') throw new Error(`unexpected header: ${header?.join()}`);
  const accepted = new Map();
  const rejected = [];
  records.forEach((row, n) => {
    const [id, customer, amount, due] = row;
    const reason =
      row.length !== 4 ? `${row.length} fields, expected 4`
      : !/^\d{6}$/.test(id) ? 'id is not six digits'
      : accepted.has(id) ? 'id seen before'
      : !/^\d{1,12}\.\d{2}$/.test(amount) ? 'amount is not a plain number with two decimals' // 12 digits keeps cents exact
      : !isDate(due) ? 'due is not a real date as YYYY-MM-DD'
      : null;
    if (reason) rejected.push({ record: n + 2, reason });
    else accepted.set(id, { id, customer, cents: Number(amount.replace('.', '')), due });
  });
  return { read: records.length, accepted: [...accepted.values()], rejected };
}
```

Run it on a file with the usual faults:

```js
import { load } from './import.mjs';

const file = [
  '\uFEFFid,customer,amount,due',
  '000417,"Patel, Rao and Co",1200.00,2027-01-31',
  '000418,"The ""Blue"" Cafe",80.50,2027-02-28',
  '419,Okafor Ltd,99.00,2027-01-15',
  '000420,Santos,"1,200.00",2027-01-15',
  '000421,Kim,45.00,03/04/2027',
  '000422,Novak,45.00,2027-02-30',
  '000417,Patel again,10.00,2027-03-01',
  '000423,Ali,12.00',
].join('\r\n');

const { read, accepted, rejected } = load(file);
console.log('read', read, '| accepted', accepted.length, '| rejected', rejected.length);
for (const a of accepted) console.log(a.id, a.customer, a.cents);
for (const r of rejected) console.log(`record ${r.record}: ${r.reason}`);
```

```text
read 8 | accepted 2 | rejected 6
000417 Patel, Rao and Co 120000
000418 The "Blue" Cafe 8050
record 4: id is not six digits
record 5: amount is not a plain number with two decimals
record 6: due is not a real date as YYYY-MM-DD
record 7: due is not a real date as YYYY-MM-DD
record 8: id seen before
record 9: 3 fields, expected 4
```

Read equals accepted plus rejected. Put that line in every run's log, and send the rejects back to whoever owns the file. `419` is probably `000419` after a trip through a spreadsheet, but "probably" is the customer's decision, not yours.

## Where it breaks in production

### The date that parses both ways

`03/04/2027` is March in one country and April in another. A library will pick one and say nothing. Agree one format, and reject the rest.

### The export that is half written

You read a file while it is still being uploaded. Ask the producer to write under a temporary name and rename when done, or to send a manifest with row counts and totals that you check.

### The job that stops quietly

A nightly import that fails is noticed. One that succeeds with zero rows may not be. Alert on the count and the newest timestamp, not only on errors.

### Their limits, your retries

A first load can be far larger than anything their API normally serves. Ask about limits before you run it, honour `Retry-After`, checkpoint so a failure does not start again, and agree a time of day.

### One key for everything

A credential with admin scope, shared in a chat message, used by three environments. When it leaks, everything stops at once. Store secrets in a secret manager, never in the repository, and know how to revoke each.

## Trade-offs

| Choice | Gains | Costs |
|---|---|---|
| Pull on a schedule | Simple, you control the pace | Stale between runs |
| Push by webhook | Fresh | You need a public endpoint, and a backfill for gaps |
| Change capture | Complete, including deletes | Database access, and you are tied to their schema |
| Reject a whole bad file | Never half applied | One bad row blocks the day |
| Accept good rows, report bad ones | Work continues | Totals will not match until fixed |

## Interview questions

### A customer says "we will just send you a CSV". What do you ask? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A sample with real edge cases, the meaning of each column, the key that identifies a row, encoding and date format, full file or changes only, how deletes appear, size, schedule, how it arrives, and who fixes a bad row.

**Follow-ups**

- The second file has a new column. What happens?
- The file contains personal data. What changes?

**Red flags**

- Starting to code from the column names.

</details>

### Sync 2 million records from their API, then keep them current. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Page with a cursor, checkpoint after each page, respect limits, upsert by their id. Record the time the load began, then poll changes from before that, with an overlap. Handle deletes separately. Reconcile counts on a schedule.

**Follow-ups**

- The API has only offset paging. What can go wrong?
- How do you know the two sides agree?

**Red flags**

- Trusting `updated_at > last_run` with no overlap and no reconciliation.

</details>

### Users must be removed within an hour of leaving the customer. How? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Single sign on stops new logins but not existing sessions or API keys. Take provisioning events through SCIM, where the provider can deactivate or delete a user, revoke sessions and keys when it arrives, keep session lifetimes short, reconcile daily in case an event is lost, and test it with a real leaver in a pilot.

**Follow-ups**

- Their provider only syncs every few hours. What do you tell them?
- What is logged, and who can see it?

**Red flags**

- "SSO handles it."

</details>

### The numbers on your dashboard do not match theirs. It is the day before the steering meeting. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Say so to your contact early. Pick one figure and one day and trace it: source count, extracted, loaded, filtered, shown. Look at time zones, late data, deletes, rejects and definitions, since "active customer" often means two things. Present the gap with its cause, or with what is known and when you will know the rest.

**Follow-ups**

- The definition is theirs and it is inconsistent. What do you do?
- How do you stop it recurring?

**Red flags**

- Adjusting the figure until it matches.

</details>

## Practise

**Exercise.** Extend `load` so that it also checks a trailer the producer adds to the end of each file, `TOTAL,<rows>,<sum of amounts>,`, and refuses the whole file when it does not match.

**Expected result.** A complete file loads. The same file cut off after any record is refused, including when the cut is at a line end, which a row by row check cannot detect. The trailer is not counted as a record.
