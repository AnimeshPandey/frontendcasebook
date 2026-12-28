---
title: "Run a model over thousands of items"
description: "Batch APIs for work nobody is waiting on: stable ids, results in any order, what to retry, and limits on size and time."
order: 39
checked: 2026-12-28
sources:
  - name: "Anthropic: batch processing"
    url: https://platform.claude.com/docs/en/build-with-claude/batch-processing
  - name: "Anthropic: model deprecations"
    url: https://platform.claude.com/docs/en/about-claude/model-deprecations
related:
  - ai/latency-and-cost
  - ai/context-and-caching
  - ai/structured-output
  - backend/queues-and-delivery
  - ai/evals
---

## In brief

For work nobody is waiting on, such as labelling old tickets or running an eval set, send one batch instead of thousands of live calls. You trade time for price: Anthropic's Message Batches cost half the standard price and may take up to 24 hours.

## How it works

Each request in a batch carries a `custom_id` that you choose, 1 to 64 letters, digits, hyphens or underscores. You submit, poll until processing has ended, then read the results. Anthropic says they can come back in any order, so match on the id. A batch holds at most 100,000 requests or 256 MB, and results stay available for 29 days.

Each result is one of four types: `succeeded`, `errored`, `canceled` or `expired`. You are not billed for the last three. An errored request with a validation error needs fixing; an expired one or a server error can be sent again.

Save this as `batch.mjs`.

```js
// The result types are the ones the Message Batches API documents. The results here are made up.
const requests = new Map(['t1', 't2', 't3', 't4'].map((id) => [`ticket-${id}`, { ticket: id }]));
const results = [
  { custom_id: 'ticket-t3', result: { type: 'expired' } },
  { custom_id: 'ticket-t1', result: { type: 'succeeded', label: 'billing' } },
  { custom_id: 'ticket-t4', result: { type: 'errored', error: { type: 'error', error: { type: 'invalid_request_error' } } } },
  { custom_id: 'ticket-t2', result: { type: 'errored', error: { type: 'error', error: { type: 'api_error' } } } },
];

const saved = new Map();
const retry = [];
const broken = [];
for (const { custom_id, result } of results) {
  if (!requests.has(custom_id)) throw new Error(`unknown id ${custom_id}`);
  if (result.type === 'succeeded') saved.set(custom_id, result.label);
  else if (result.type === 'errored' && result.error.error.type === 'invalid_request_error') broken.push(custom_id);
  else retry.push(custom_id); // expired, canceled or a server side error
}
const missing = [...requests.keys()].filter((id) => !results.some((r) => r.custom_id === id));

console.log('saved  ', JSON.stringify([...saved]));
console.log('retry  ', retry.join(' '));
console.log('fix    ', broken.join(' '));
console.log('missing', missing.length);
```

It prints:

```text
saved   [["ticket-t1","billing"]]
retry   ticket-t3 ticket-t2
fix     ticket-t4
missing 0
```



## Where it breaks in production

- **Matching by position.** Results arrive in another order and every label lands on the wrong record.
- **Ids that carry nothing.** `request-1` cannot be traced to a row after a restart. Use an id made from your own key.
- **Errors found at the end.** Parameters are validated asynchronously, so a bad request shape shows up after the batch finishes. Send one live request with the same shape first.
- **Retrying everything.** You pay again for work that succeeded. Retry only what failed for a passing reason, and cap the attempts.
- **Succeeded but unusable.** The request worked and the output was cut off or refused. Check the stop reason and validate the content.
- **Writing results twice.** A rerun of your importer must not create duplicates. Upsert by your id.
- **Waiting too long.** Results can be downloaded for 29 days after the batch was created. Save them when it ends.

## Trade-offs

| Path | Gives | Costs |
| --- | --- | --- |
| Batch | Lower price, high volume | Up to a day of delay |
| Live calls through your own queue | Results one by one, your own pacing | Full price, rate limits to manage |
| Live calls, streaming | A person can watch and stop it | Only for work someone is waiting on |

A prompt shared by every request can also be cached; Anthropic suggests the one hour cache for batches, since they can run longer than five minutes. Measure the hit rate before you count on it.

## Interview questions

### You must classify two million old records with a model. Design it (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Estimate tokens and cost first and test on a sample. Split into batches under the limits, use ids made from record keys, record each batch id, poll, import results idempotently, send failures for passing reasons again with a cap, and report what is left.

**Follow-ups**

- How do you resume after your job crashes?
- How do you know the labels are right?

**Red flags**

- A loop of live calls in one script.
- No record of which batches were sent.

</details>

### What makes a batch job safe to run twice (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Stable ids, a record of submitted batches, and writes that replace by key instead of appending. Then a rerun skips or overwrites finished work and sends only what is missing.

**Follow-ups**

- Where do you keep the record?

**Red flags**

- Deleting all results and starting again.

</details>

### Some requests in a batch failed. What do you do (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Separate them by result type and error. Fix bad requests before sending them again, resend expired and server errors with a capped number of attempts, and report anything that still fails, with its id.

**Follow-ups**

- Are failed requests billed?
- When do you stop retrying?

**Red flags**

- Running the whole batch again.
- Dropping failures silently.

</details>

## Practise

**Exercise.** Run the sample. Then remove the result for `ticket-t2` and decide what the importer should do about it.

**Expected result.** `missing` becomes 1. An id with no result after the batch has ended should be reported and sent again, never counted as done.
