---
title: Capacity estimates, with the units kept
description: From daily users to requests per second, storage, requests in flight and tokens per minute, in a form you can do on a whiteboard.
order: 2
checked: 2026-12-27
sources:
  - name: "Google SRE Workbook: Introducing Non-Abstract Large System Design"
    url: https://sre.google/workbook/non-abstract-design/
  - name: "AWS Lambda documentation: concurrency is request rate times duration"
    url: https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html
  - name: "Claude API documentation: rate limits (requests and tokens per minute)"
    url: https://platform.claude.com/docs/en/api/rate-limits
cases: []
book:
  - 47-api-styles-and-bff
related:
  - system-design/rate-limiter
  - backend/indexes-and-query-plans
---

## In brief

An estimate tells you which problem you have. A system that writes 3 rows a second and one that writes 30,000 need different designs, and you cannot tell which you are building from the feature list. Interviewers want to see assumptions said out loud, units kept and a conclusion drawn. Google's SRE workbook says the same of its own method: the reasoning and the assumptions matter more than the final values.

## How it works

Five numbers cover most designs.

| Number | From |
|---|---|
| Requests per second, average | requests per day ÷ 86,400 |
| Requests per second, peak | average × a peak factor you state |
| Storage per year | writes per day × bytes each × 365 |
| Requests in flight | arrival rate × time each one takes |
| Machines or tokens needed | peak ÷ what one unit can do |

The fourth is the one frontend engineers tend not to have met. AWS gives it as: concurrency = average requests per second × average request duration in seconds. At 100 requests a second, one second each means 100 in flight; 500 ms means 50.

Here is a chat assistant, worked as code so the units stay visible. Every figure in `assume` is made up for the exercise: in a real design you would ask for them or measure them.

```js
const assume = {
  dailyUsers: 200_000,
  messagesPerUser: 5,
  peakFactor: 4,
  secondsPerReply: 8,
  inputTokens: 2_000, // prompt, history and documents
  outputTokens: 400,
  bytesPerMessage: 2_000, // text and metadata, one stored message
};

const perDay = assume.dailyUsers * assume.messagesPerUser;
const average = perDay / 86_400;
const peak = average * assume.peakFactor;

console.log('replies a day        ', perDay);
console.log('replies/s, average   ', average.toFixed(1));
console.log('replies/s, peak      ', peak.toFixed(1));
console.log('streams open at peak ', Math.round(peak * assume.secondsPerReply));
console.log('requests/min at peak ', Math.round(peak * 60));
console.log('input tokens/min     ', Math.round(peak * 60 * assume.inputTokens));
console.log('output tokens/min    ', Math.round(peak * 60 * assume.outputTokens));
// two stored messages per reply: the question and the answer
console.log('GB a year, raw text  ', Math.round((perDay * 2 * assume.bytesPerMessage * 365) / 1e9));
```

It prints:

```text
replies a day         1000000
replies/s, average    11.6
replies/s, peak       46.3
streams open at peak  370
requests/min at peak  2778
input tokens/min      5555556
output tokens/min     1111111
GB a year, raw text   1460
```

Now draw the conclusion, which is the point of the exercise. A few dozen requests a second is small for a web tier. A few hundred open streams is small for one server that does not block. About 1.5 TB a year before indexes and copies is a database you must plan, not a problem. Millions of input tokens a minute is the hard limit: model APIs meter requests, input tokens and output tokens per minute, so the design is about that budget. Cache the unchanging start of the prompt, cut the history, queue what can wait and ask for a higher limit early.

## Where it breaks in production

### Sizing for the average

Traffic has a daily shape and sudden spikes. State the peak factor, say why, and say what happens above it: queue, refuse or degrade. Rate limits can be enforced over intervals shorter than a minute, so a burst can be refused while the minute total looks fine.

### Bits, bytes and overheads

Networks are quoted in bits per second, files in bytes: a factor of eight. Stored data also carries indexes, replicas and backups. Say which figure is raw.

### The average hides the big one

One customer with a thousand times the data, one document that is 300 pages, one channel everyone watches. Estimate the largest single item as well as the total.

### Duration changes everything

Concurrency is rate times duration. When a dependency slows from 100 ms to 10 s, requests in flight rise a hundred times at the same traffic, and connection pools and memory run out. Timeouts and limits come from this.

### Numbers nobody checks again

Write the assumptions next to the design and put each one on a dashboard. An estimate is a guess with a date on it.

## Trade-offs

| Approach | Good for | Watch for |
|---|---|---|
| Round hard, one significant figure | Choosing a design in an interview | Stacked rounding that moves you across a limit |
| Spreadsheet with ranges | Budgets and reviews | False precision |
| Load test | What one machine can really do | Test data and traffic unlike production |
| Measure in production | Everything, later | You need it built |

## Interview questions

### How many requests per second is a million a day? (junior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** About 12 on average, since a day has 86,400 seconds, and more at peak. I would assume a peak factor, say 3 to 5 for a product used in working hours, and ask for real traffic if there is any.

**Follow-ups**

- When would the peak factor be far higher?
- Does your answer change the design?

**Red flags**

- A number with no unit, or no word about peaks.

</details>

### Your service handles 50 requests a second and the upstream takes 4 seconds. What must you provision? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** About 200 requests in flight on average. Each holds a connection and some memory, so check the pool sizes, the server's limits and the upstream's concurrency limit. Plan for the slow case too: with a 30 second timeout the same traffic can hold 1,500.

**Follow-ups**

- What do you do when the pool is full?
- Would a queue help, and what does it cost the user?

**Red flags**

- Adding CPU for a service that is waiting.

</details>

### Estimate the storage for chat history, then tell me what you would do with it. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Messages a day × bytes × 365, stated as raw, then multiplied for indexes and copies with an assumption I name. Then the decision: how it is read (by conversation, newest first), how long it is kept, what moves to cheaper storage and what must be deletable for one person.

**Follow-ups**

- Attachments are allowed. What changes?
- How do you delete one user's data everywhere?

**Red flags**

- A total with no access pattern and no retention rule.

</details>

### The model provider gives you a tokens per minute limit. How do you stay inside it? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Estimate peak tokens a minute first. Then reduce tokens per request (shorter history, retrieved passages instead of whole documents, cached prefixes, which some providers count differently), cap concurrency at a gateway, queue batch work behind interactive work, honour `retry-after` with jitter, and watch the headroom. Decide what users see when it is full.

**Follow-ups**

- Several teams share one limit. Who gets it?
- Your retries make it worse. Why?

**Red flags**

- Retrying at once, in every layer.

</details>

### Defend an assumption you made that could be wrong by ten times. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Name it, show what in the design depends on it, and say what would change at ten times and at a tenth. Then say how you will learn the truth cheaply: a log line in the current product, a pilot, a question to the customer. Prefer the design that can be changed when the number arrives.

**Follow-ups**

- Which number would you measure first?
- What did you choose not to estimate?

**Red flags**

- Treating a guess as a requirement.

</details>

## Practise

**Exercise.** A service delivers webhooks: 5,000 customers, each receiving 2,000 events a day of 4 KB. A delivery takes 300 ms on average and the peak factor is 5. Work out average and peak deliveries per second, how many are in flight at peak, and a day's payload volume. Then redo the in flight figure if one tenth of customers start timing out after 10 seconds.

**Expected result.** 10 million events a day is about 116 a second on average and about 579 at peak. At 300 ms that is about 174 in flight. A day is 40 GB of payloads. With a tenth of deliveries taking 10 seconds, the average duration is 1.27 s and the in flight figure is about 735, more than four times as many, from customers you do not control. That is why each customer needs its own limit and queue.
