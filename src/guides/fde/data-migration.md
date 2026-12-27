---
title: Moving a customer's data without losing any
description: "Loads that skip rows quietly, values that change on the way in and the reconciliation that proves what arrived."
order: 9
checked: 2026-12-27
sources:
  - name: "PostgreSQL: COPY"
    url: https://www.postgresql.org/docs/current/sql-copy.html
  - name: "PostgreSQL: INSERT and ON CONFLICT"
    url: https://www.postgresql.org/docs/current/sql-insert.html
related:
  - coding/messy-data
  - fde/connecting-customer-systems
  - backend/idempotency-keys
---

## In brief

A migration that finishes without an error can still be wrong. Rows get skipped, codes lose their leading zeros and dates swap day and month. The customer finds out weeks later. Prove what arrived before anyone relies on it.

## How it works

Load into a staging table as text first. Convert in a second step you can rerun, and send rows that fail to a reject list with a reason. Make the load safe to repeat by keying on an id from the source.

Then reconcile: every source id is accounted for, and the fields that matter match after the agreed conversion. Counts alone miss changed values.

Save this as `reconcile.mjs`:

```js
// Every source row is loaded unchanged, rejected with a reason, or reported.
export function reconcile(source, target, rejected, fields) {
  const report = { matched: 0, rejected: 0, missing: [], changed: [], extra: [], twice: [] };
  const loaded = new Map();
  for (const row of target) loaded.has(row.id) ? report.twice.push(row.id) : loaded.set(row.id, row);
  const refused = new Set(rejected.filter((row) => row.reason).map((row) => row.id));
  for (const row of source) {
    const copy = loaded.get(row.id);
    loaded.delete(row.id);
    if (!copy) refused.has(row.id) ? report.rejected++ : report.missing.push(row.id);
    else {
      // a field the source does not have is reported, so a typing mistake cannot pass
      const wrong = fields.filter((f) => row[f] === undefined || String(copy[f]) !== String(row[f]));
      wrong.length ? report.changed.push(`${row.id}: ${wrong.join(', ')}`) : report.matched++;
    }
  }
  report.extra = [...loaded.keys()];
  return report;
}
```

Save this as `reconcile-check.mjs`:

```js
import { reconcile } from './reconcile.mjs';

const source = [
  { id: 'c1', postcode: '02139', total: '10.50' },
  { id: 'c2', postcode: '94016', total: '7.00' },
  { id: 'c3', postcode: '10001', total: '12,00' },
  { id: 'c4', postcode: '60601', total: '3.00' },
];
const target = [
  { id: 'c1', postcode: Number('02139'), total: '10.50' },
  { id: 'c2', postcode: '94016', total: '7.00' },
];
const rejected = [{ id: 'c3', reason: 'total is not a number' }];
console.log(source.length, 'in,', target.length, 'loaded');
console.log(reconcile(source, target, rejected, ['postcode', 'total']));
```

It prints:

```text
4 in, 2 loaded
{
  matched: 1,
  rejected: 1,
  missing: [ 'c4' ],
  changed: [ 'c1: postcode' ],
  extra: [],
  twice: []
}
```

A postcode lost its zero and one row vanished with no reason. Compare money and dates in one agreed text form, or a difference in formatting will look like a change.

## Where it breaks in production

### The load skips rows and says so quietly

`COPY` stops on a bad value by default. With `ON_ERROR ignore` it discards a row whose value cannot be converted to the column's type, carries on and reports the number in a notice at the end. Other errors, such as a broken constraint, still stop it. Capture notices and fail the job if the count is not what you agreed.

### The source has duplicate keys

An `INSERT` with `ON CONFLICT DO UPDATE` may not change the same row twice in one command, so it raises an error. In separate commands there is no error and the later row overwrites the earlier one. Decide which duplicate wins before loading, and tell the customer.

### The source keeps changing

A copy taken on Monday misses Tuesday. Agree a freeze, or copy changes continuously and reconcile again at the switch.

### There is no way back

Keep the old system readable, and write down the point after which going back loses new data.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Stop on the first bad row | Nothing wrong gets in | Many slow rounds with messy data |
| Load good rows and collect rejects | Progress and a list to fix | Partial data must be kept out of use |
| One big switch | One moment to explain | A long window and a hard rollback |
| Move in slices | Smaller risk each time | Two systems to keep in step |

## Interview questions

### How do you know a migration worked? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Every source record is matched or rejected with a reason, important fields are compared, totals agree and the customer checks a sample of real cases.

**Follow-ups**

- Why is a row count not enough?

**Red flags**

- ‘The script finished.’

</details>

### Ten days of data loaded and 2% failed. The launch is Friday. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Group the failures by reason, show the customer which business cases they are, agree what must be fixed before launch and what can follow, and record who accepted the gap.

**Follow-ups**

- What if the 2% are the biggest accounts?

**Red flags**

- Loosening the checks until it loads.

</details>

### Plan moving a live order system with no downtime. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Start capturing changes first, then backfill in batches without letting the backfill overwrite a newer row. Keep both in step from that change stream or an outbox, compare continuously, move reads first and writes last behind a switch, keep a tested way back and remove the old path only after a period you agreed.

**Follow-ups**

- How do you handle deletes?

**Red flags**

- Writing to both from the application with no reconciliation.

</details>

## Practise

**Exercise.** Extend `reconcile` to report ids that appear twice in the source.

**Expected result.** A source with the same id twice lists it once under a new field, and the second copy is not reported as missing.
