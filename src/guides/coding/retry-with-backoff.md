---
title: "Coding round: retry with backoff"
description: "Write retry in an interview: a limit, a growing randomised wait, a test for which errors to retry, and tests without real time."
order: 9
checked: 2026-12-28
sources:
  - name: "AWS: exponential backoff and jitter"
    url: https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/
  - name: "RFC 9110: Retry-After"
    url: https://www.rfc-editor.org/rfc/rfc9110.html#name-retry-after
related:
  - backend/timeouts-retries-and-breakers
  - backend/idempotency-keys
  - coding/concurrency-limit
---

## In brief

"Write a function that retries a failing call." The first version takes five lines. The round is about what you add next: a limit, a wait that grows and is randomised, a way to say which errors are worth another try, and a way to test it without waiting.

## How it works

1. **Say the contract.** How many tries in total, what it returns, which error it throws at the end.
2. **Loop, do not recurse**, and throw the last error unchanged.
3. **Grow the wait** and cap it.
4. **Randomise it.** AWS calls a wait picked between zero and the growing limit full jitter. It stops clients retrying in step.
5. **Choose what to retry.** A bad request will fail again. A timeout or a busy server may not.
6. **Inject** the wait and the random source so that tests are instant and exact.

Save this as `retry.mjs`.

```js
// Retry with a growing, randomised wait. Time and chance are passed in so tests can fix them.
export async function retry(task, { tries = 4, base = 100, cap = 2000, retryable = () => true,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)), random = Math.random } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task(attempt);
    } catch (error) {
      if (attempt >= tries || !retryable(error)) throw error;
      await wait(random() * Math.min(cap, base * 2 ** (attempt - 1)));
    }
  }
}

const waits = [];
const options = { wait: async (ms) => waits.push(ms), random: () => 0.5 };
const flaky = async (attempt) => {
  if (attempt < 3) throw new Error('busy');
  return `ok on try ${attempt}`;
};

console.log(await retry(flaky, options), 'after waits', waits.join(', '));
waits.length = 0;
await retry(async () => { throw new Error('busy'); }, options).catch((error) => console.log('gave up:', error.message, 'after waits', waits.join(', ')));
```

It prints:

```text
ok on try 3 after waits 50, 100
gave up: busy after waits 50, 100, 200
```

By default this retries every error, so in real code pass `retryable`. The fixed random source gives half of each limit: 50 of 100, then 100 of 200. In real use the default `Math.random` spreads them.

## Where it breaks in production

- **Retrying a write** that is not safe to repeat.
- **Retries in every layer.** Three tries in each of three layers can become 27 calls.
- **Ignoring `Retry-After`.** A server can say how long to wait, for instance with a 503.
- **No overall deadline.** The caller gave up long ago and the loop goes on.
- **No way to cancel.** Ask whether to accept an abort signal, and stop the wait when it fires.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Fixed wait | Easy to predict | Clients stay in step and hit together |
| Exponential with jitter | Spreads load | A single caller may wait longer than needed |
| Retry budget across requests | Protects a struggling service | Shared state to keep |

## Interview questions

### How many calls does `tries: 4` make? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** At most four in total: one call and three retries. Say which you mean, since `retries: 4` would be five.

**Follow-ups**

- What is returned on success?

**Red flags**

- Off by one without noticing

</details>

### Why add randomness to the wait? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Callers that failed together would otherwise retry together and overload the service again.

**Follow-ups**

- What is the range in your code?

**Red flags**

- Saying it is for security

</details>

### Which errors do you retry? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Ones that may pass on their own: timeouts, connection resets, 429 and 503. Not invalid input or a refused login. Writes only with an idempotency key.

**Follow-ups**

- What about a 500?

**Red flags**

- Retrying everything

</details>

### Retries made an outage worse. Why, and what do you change? (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** They multiplied load on a service that was already failing. Retry in one layer, use a budget or a circuit breaker, and honour the server hints.

**Follow-ups**

- How would you see it on a dashboard?

**Red flags**

- Adding more retries

</details>

## Practise

**Exercise.** In `retry.mjs`, add `cap: 150` to `options`. Predict both lists of waits.

**Expected result.** `after waits 50, 75` on success and `after waits 50, 75, 75` on giving up. With the random source fixed at 0.5, each wait is half of the capped limit.
