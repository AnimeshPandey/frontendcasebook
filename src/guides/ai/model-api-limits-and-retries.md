---
title: "Model API limits and retries"
description: "Handle rate limits, overload and failures from model APIs: which errors to retry, how long to wait, errors in a stream and a budget for the user."
order: 43
exercise: model-api-limits-and-retries
checked: 2026-12-29
sources:
  - name: "Claude API: rate limits"
    url: https://platform.claude.com/docs/en/api/rate-limits
  - name: "Claude API: errors"
    url: https://platform.claude.com/docs/en/api/errors
related:
  - ai/llm-gateway
  - ai/latency-and-cost
  - ai/batch-processing
  - coding/retry-with-backoff
  - backend/idempotency-keys
---

## In brief

A model API will refuse you sometimes: too many requests, too many tokens, a sudden jump in traffic or a busy provider. Decide in advance which failures are worth another try, how long a person will wait and what they see when the answer is no.

## How it works

- **Know the limits.** Providers limit requests and tokens per minute. Claude uses a token bucket, so capacity refills continuously, and also caps how fast usage may grow.
- **Count the right tokens.** By default on the Claude API, input read from the cache does not count toward the input token limit, though writing to the cache does. A good hit rate raises what you can send.
- **Sort the errors.** Retry 408, 409, 429 and server errors, which is what most of Anthropic's SDKs do by default, twice. They also retry connection errors and timeouts, and follow an `x-should-retry` header when there is one. Your own code should do the same. The sample decides by status only. Do not retry a bad request unchanged.
- **Obey `retry-after`.** When it is present, wait that long. Otherwise back off and add randomness.
- **Check the SDK before adding your own loop.** Two layers of retries multiply.
- **Give each request a time budget.** A person watching a spinner is not served by a wait of an hour.
- **Queue what can wait** and keep capacity for people.

Save this as `retry.mjs`.

```js
// Decide what to do with a failed model call. The statuses are the ones Anthropic's SDKs retry.
function decide({ status, retryAfter }, attempt, { maxAttempts = 4, budgetMs = 30_000, spentMs = 0, random = () => 0.5 } = {}) {
  const retryable = [408, 409, 429].includes(status) || status >= 500;
  if (!retryable) return 'give up: fix the request';
  if (attempt >= maxAttempts) return 'give up: out of attempts';
  // The server's own wait wins. Otherwise back off with jitter.
  const waitMs = retryAfter != null ? retryAfter * 1000 : Math.round(random() * 1000 * 2 ** attempt);
  if (spentMs + waitMs > budgetMs) return `give up: ${waitMs} ms is more than the user will wait`;
  return `retry in ${waitMs} ms`;
}

console.log(decide({ status: 400 }, 1));
console.log(decide({ status: 429, retryAfter: 2 }, 1));
console.log(decide({ status: 429, retryAfter: 3600 }, 1));
console.log(decide({ status: 529 }, 2));
console.log(decide({ status: 500 }, 4));
```

It prints:

```text
give up: fix the request
retry in 2000 ms
give up: 3600000 ms is more than the user will wait
retry in 2000 ms
give up: out of attempts
```



## Where it breaks in production

- **A 429 that will not clear.** A monthly spend cap also returns 429, with no `retry-after`, and fails until access resumes.
- **Retries stacked in layers.** SDK, service and client each try three times: 27 calls for one click.
- **An error after success.** In a stream, a failure can arrive after a 200, as an error event. Check for it, and decide what to do with the half answer.
- **Repeating a tool that already ran.** Retrying a step with side effects needs an idempotency key.
- **A sudden switch of traffic.** Moving everything to a new model can hit its growth limit.
- **One customer using everything.** Limit each tenant yourself.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Retry at once | Fast when the fault was brief | Adds load to a busy service |
| Back off with jitter | Spreads the retries | Slower for this request |
| Fall back to another model | Keeps working | Different output, needs its own checks |
| Queue | Survives spikes | The user waits or comes back |

## Interview questions

### A model call fails with 429. What do you do? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Read the headers and the error. With retry-after, wait that long if the user will. Without it, back off with jitter and a small attempt limit, and check whether it is a spend cap that will not clear. If it cannot succeed in time, say so or queue the work.

**Follow-ups**

- Who else is retrying?
- What do you log?

**Red flags**

- Retrying in a tight loop
- No attempt limit

</details>

### You are launching a feature that will multiply traffic. How do you prepare? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Estimate requests and tokens per minute at peak, compare with limits, ask for more ahead of time and ramp up gradually, since sharp growth can be refused below the limit. Cache the shared prefix, cap output, set per tenant limits, and plan what degrades first.

**Follow-ups**

- What degrades first?
- How do you test this?

**Red flags**

- Assuming limits do not apply
- Launching to everyone at once

</details>

### The stream stops half way with an error. What does the user see? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Keep the partial text, mark it as incomplete and offer to retry. A retry starts a new answer that may differ, so replace and do not append. Never execute a tool call whose arguments did not finish. Record the request id.

**Follow-ups**

- How do you tell a finished answer from a cut one?
- What if a tool already ran?

**Red flags**

- Showing half an answer as complete
- Appending the retry to the old text

</details>

## Practise

**Exercise.** In `retry.mjs`, remove `retryAfter != null ? retryAfter * 1000 :`.

**Expected result.** The second and third lines become "retry in 1000 ms". The client now hammers a server that asked for 2 seconds, and retries a request that was told to wait an hour.

### Write it in the page

**Plan the waits.** Write `retryWaits(responses, { base, cap, attempts })`. The responses are what each attempt in turn gets back, as `{ status, retryAfter }`. Retry 408, 409, 429 and server errors. Wait `retryAfter` seconds when there is one, and otherwise `base`, doubled for each retry and no more than `cap`. Never make more than `attempts` attempts. Return the waits in order. Real code adds randomness to the backoff, left out here so the answer can be checked.

<div class="lesson-step" data-step="write"></div>

<details>
<summary>A solution</summary>

```js
function retryWaits(responses, { base, cap, attempts }) {
  const waits = [];
  for (let i = 0; i < responses.length && i < attempts - 1; i += 1) {
    const { status, retryAfter } = responses[i];
    const again = status === 408 || status === 409 || status === 429 || status >= 500;
    if (!again) break;
    // ?? keeps a retryAfter of 0, where || would throw it away.
    waits.push(retryAfter ?? Math.min(cap, base * 2 ** i));
  }
  return waits;
}
```

</details>
