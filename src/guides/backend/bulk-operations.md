---
title: "Bulk operations and partial failure"
description: "Design imports and batch endpoints: all or nothing or per item results, safe retries, limits, asynchronous jobs and error reports people can use."
order: 52
checked: 2026-12-28
sources:
  - name: "Google AIP-233: batch create"
    url: https://google.aip.dev/233
  - name: "RFC 4918: WebDAV, the 207 Multi-Status response"
    url: https://www.rfc-editor.org/rfc/rfc4918.html#section-11.1
related:
  - backend/idempotency-keys
  - backend/api-design
  - backend/queues-and-delivery
  - fde/data-migration
---

## In brief

Acting on many items at once raises a question a single item never does: what if some succeed? Decide that, say it in the response and make it safe to send the same batch again.

## How it works

- **Choose the rule.** All or nothing when the items depend on each other. Item by item when they are independent. Google's API guidance says a synchronous batch create must be all or nothing, and lets an asynchronous one allow partial success.
- **Report every item,** with its position or key, a status and a reason. WebDAV defines a `207 Multi-Status` for this, and many APIs use their own body with `200`.
- **Give each item a key** from the client, so a retry can skip what is done.
- **Limit the size** of a request.
- **Make large work a job:** accept it, return an id, let the client poll, and offer the failures as a file.
- **Validate before writing** where you can, so people fix the whole file at once.

Save this as `bulk.mjs`.

```js
// Importing a batch with one bad row: all or nothing, or row by row. Then the client retries.
function createStore() {
  const saved = new Map();
  let next = 0;
  return { saved, insert: (item) => saved.set(item.key ?? `row-${++next}`, item.email) };
}
const valid = (item) => item.email.includes('@');

function allOrNothing(store, items) {
  if (!items.every(valid)) return items.map((item) => (valid(item) ? 'not saved' : 'invalid email'));
  items.forEach(store.insert);
  return items.map(() => 'saved');
}

function rowByRow(store, items) {
  return items.map((item) => {
    if (!valid(item)) return 'invalid email';
    if (item.key && store.saved.has(item.key)) return 'already saved';
    store.insert(item);
    return 'saved';
  });
}

const emails = ['a@x.test', 'b@x.test', 'c', 'd@x.test'];
const plain = emails.map((email) => ({ email }));
const keyed = emails.map((email, i) => ({ key: `import-7-line-${i + 1}`, email }));

const first = createStore();
console.log('all or nothing:', allOrNothing(first, plain).join(', '), `| stored ${first.saved.size}`);
for (const [label, items] of [['no keys', plain], ['with keys', keyed]]) {
  const store = createStore();
  rowByRow(store, items);
  const again = rowByRow(store, items);
  console.log(`row by row, ${label}, sent twice: ${again.join(', ')} | stored ${store.saved.size}`);
}
```

It prints:

```text
all or nothing: not saved, not saved, invalid email, not saved | stored 0
row by row, no keys, sent twice: saved, saved, invalid email, saved | stored 6
row by row, with keys, sent twice: already saved, already saved, invalid email, already saved | stored 3
```



## Where it breaks in production

- **A retry that duplicates** everything that had succeeded.
- **One `400` for a thousand rows** with no hint of which.
- **Stopping at the first error,** so fixing a file takes twenty uploads.
- **A request that outlives the timeout,** leaving the client with no idea what happened.
- **One huge transaction** that holds locks for minutes.
- **A success status** over a body where everything failed, which monitoring reads as healthy.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| All or nothing | Simple to reason about | One bad row blocks all |
| Item by item | Progress despite errors | The client must handle mixed results |
| Synchronous | Immediate answer | Bounded size |
| Job with status | Any size, resumable | More endpoints and state |

## Interview questions

### Design an endpoint that imports 50,000 contacts. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Accept a file and return a job id. Validate, then process in chunks, keyed by line so it can resume. Report counts and give a file of failed lines with reasons. Limit concurrent imports per account.

**Follow-ups**

- What if the worker dies half way?
- What about duplicates in the file?

**Red flags**

- One synchronous request
- No way to see failures

</details>

### Batch request, some items fail. What status code? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** For all or nothing, an error status and nothing saved. For item by item, a success with per item results, or 207 if your clients understand it. Document it, and make sure monitoring counts item failures.

**Follow-ups**

- How do clients retry?
- What do you log?

**Red flags**

- 200 with no detail
- Unclear whether anything was saved

</details>

### A client times out and sends the batch again. What protects you? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** An idempotency key for the batch or a key per item stored with the result, with a unique constraint. A repeat returns the earlier outcome.

**Follow-ups**

- How long do you keep keys?
- What if the second batch differs?

**Red flags**

- Hoping clients do not retry
- Checking then inserting without a constraint

</details>

## Practise

**Exercise.** In `bulk.mjs`, change the third address from `c` to `c@x.test`.

**Expected result.** All or nothing stores 4. Sent twice without keys, row by row stores 8, and with keys it stores 4.
