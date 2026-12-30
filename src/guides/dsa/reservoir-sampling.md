---
title: "Reservoir sampling: a fair sample of a stream you cannot keep"
description: "Keep a fair sample of a stream of unknown length in fixed memory. Predict, trace, then write it in your browser."
order: 29
checked: 2026-12-30
lesson: reservoir-sampling
sources:
  - name: "NIST Dictionary of Algorithms: reservoir sampling"
    url: https://xlinux.nist.gov/dads/HTML/reservoirSampling.html
  - name: "OpenTelemetry: sampling"
    url: https://opentelemetry.io/docs/concepts/sampling/
  - name: "PostgreSQL: TABLESAMPLE"
    url: https://www.postgresql.org/docs/current/sql-select.html
  - name: "MDN: Math.random"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math/random
related:
  - dsa/heaps
  - dsa/bloom-filter
  - backend/logs-metrics-traces
---

## In brief

A service kept a sample of 20,000 request traces from each hour for debugging. It treated the sample as state that must not be changed in place, and built a new copy of it for every request, whether or not anything changed. On a busy hour, choosing the sample took longer than serving the requests. The story is made up.

```js
function sample(items, k, draws) {
  let kept = items.slice(0, k);
  for (let i = k; i < items.length; i += 1) {
    const j = Math.floor(draws[i] * (i + 1));
    kept = kept.map((old, at) => (at === j ? items[i] : old));
  }
  return kept;
}
```

Most requests change nothing in the sample, so there is nothing to copy. One write now and then is enough, and the length of the stream does not need to be known.

## How it works

Keep the first k items. When item number n arrives after that, draw a place from 1 to n. If the place is one of the first k, the new item takes it; otherwise it is let go. Later items get in less often, in exactly the proportion that keeps every item's chance the same. In the code the random numbers are handed in, so that a run can be checked.

### Predict

This version replaces a random one of the 2 kept items every time. The items are 1, 2, 3 and 4, and each random number is 0.9. Does it return `[1,2]`, `[1,4]` or `[3,4]`?

```js
function sample(items, k, draws) {
  const kept = items.slice(0, k);
  for (let i = k; i < items.length; i += 1) {
    kept[Math.floor(draws[i] * k)] = items[i];
  }
  return kept;
}
```

<div class="lesson-step" data-step="predict"></div>

<details>
<summary>Answer</summary>

It returns [1,4]. Every new item gets in, so early items are pushed out far more often than late ones. A new item must get in only sometimes, and less often as the stream grows.

</details>

### Trace it

Two places are kept, starting with a and b. The items c, d, e and f arrive, and the places drawn, counting from 0, are 0, 3, 1 and 4. What is kept after each?

<div class="lesson-step" data-step="trace"></div>

<details>
<summary>The whole table</summary>

| Item | Place drawn | Kept |
|---|---|---|
| c | 0 | c b |
| d | 3 | c b |
| e | 1 | c e |
| f | 4 | c e |

</details>

### Read a solution

```js
function sample(items, k, draws) {
  // The first k are in.
  const kept = items.slice(0, k);
  for (let i = k; i < items.length; i += 1) {
    // A place among all i + 1 items seen so far.
    const j = Math.floor(draws[i] * (i + 1));
    if (j < k) kept[j] = items[i];
  }
  return kept;
}
```

### Put it in order

<div class="lesson-step" data-step="order"></div>

The lines are those of the solution above, mixed with two that look right and are not.

<div class="lesson-static">

```text
}
}
for (let i = k; i < items.length; i += 1) {
const j = Math.floor(draws[i] * (i + 1));
if (j <= k) kept[j] = items[i];
if (j < k) kept[j] = items[i];
const kept = items.slice(0, k);
const j = Math.floor(draws[i] * k);
return kept;
function sample(items, k, draws) {
```

</div>

### Why it works

After n items, each should be kept with chance k/n. The newest gets in with chance k/n, since k of the n places are kept ones. An item already held is pushed out only if the newest lands on its own place, a chance of 1/n. It was held with chance k/(n-1) before, and k/(n-1) times (n-1)/n is k/n.

### Mistakes that look right

| The change | Call | Should give | Gives |
|---|---|---|---|
| Draws among the k places, not all seen | `sample([1,2,3,4], 2, [0,0,0.9,0.9])` | `[1,2]` | `[1,4]` |
| Leaves the new item out of the draw | `sample([1,2,3], 2, [0,0,0.8])` | `[1,2]` | `[1,3]` |
| `<=` lets in a place past the end | `sample([1,2,3,4], 2, [0,0,0.7,0])` | `[4,2]` | `[4,2,3]` |
| Starts replacing from the first item | `sample([1,2,3], 2, [0.9,0,0.9])` | `[1,2]` | `[2,2]` |

The first two still return k real items, so only the odds are wrong. Test them by running many times and counting how often each item is kept.

### What it costs

One pass and one draw for each item after the first k, and memory for k items.

The counts keep ten items. Each number is how many entries were copied into a new list.

| Items | Change in place | A new copy for each item |
|---|---|---|
| 1,000 | 10 | 9,910 |
| 10,000 | 10 | 99,910 |
| 100,000 | 10 | 999,910 |

## Where it breaks in production

- **Rare events vanish.** A uniform sample of 100 from a million requests with ten failures will usually hold none of them. Keep errors separately.
- **Restarts.** The sample and the count live in memory. If the sample is restored and the count is not, new items get in far too easily.
- **Joining samples.** Two samples of 100 from servers with very different traffic cannot simply be put together. Each item stands for a different number of requests.
- **Weak randomness.** `Math.random` is not cryptographically secure. If being chosen matters, as for an audit, use `crypto.getRandomValues`.

## Trade-offs

| Way | Memory | Sample size | Use when |
|---|---|---|---|
| Keep all, then pick | Every item | Exact | The list is small |
| A fixed chance for each | Nothing held back | Grows with traffic | A rate is what you need |
| Reservoir | k items | At most k | A fixed size from an unknown length |
| A reservoir for each group | k for each group | At most k a group | Every endpoint must appear |

### If the question changes

| If you are asked for | Change | Call | Gives |
|---|---|---|---|
| Say how many were seen, so samples can be weighed | Return the count with the sample | `sample([1,2,3], 2, [0,0,0.4])` | `{"seen":3,"kept":[1,3]}` |
| How often the sample changed | Count the replacements | `sample([1,2,3,4], 2, [0,0,0.4,0.9])` | `1` |

### When to use something else

- The whole list is in memory: shuffle the first k places of it.
- You need a share, not a fixed number: keep each item with a fixed chance.
- Some items matter more: keep every error and sample the rest.
- The choice depends on how a request ends: decide after it has finished.
- The rows are in PostgreSQL: `TABLESAMPLE` returns a share of a table.

## Interview questions

### Pick one line at random from a file too large to load. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** I read it once and keep one line. Line number n replaces the kept one with chance 1 in n. The first line is kept for certain, the second replaces it half the time, and so on, and at the end every line has had the same chance. Memory is one line.

**Follow-ups**

- Pick ten lines.
- The file is split across machines.

**Red flags**

- Counts the lines first and reads the file twice without saying so.
- Replaces the kept line with a fixed chance.

</details>

### Show that each item has the same chance of being kept. (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** It holds at the start, when all k are kept with chance 1. Suppose after n minus 1 items each is kept with chance k over n minus 1. The next gets in with chance k over n. A kept item is lost only if the new one lands on its place, chance 1 over n, so it stays with chance n minus 1 over n. Multiplying gives k over n, which is what the new item has too.

**Follow-ups**

- Why must the place be drawn from all n?
- How would you test it in code?

**Red flags**

- Argues from a few examples.
- Forgets that the earlier items must be checked too.

</details>

### Traces are sampled at 1 in 100 and the failing request is never there. What do you change? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A choice made when the request starts cannot know it will fail. I move the choice to the end: a collector waits a set time for the spans of each trace, then keeps those with errors or unusual latency, and a small share of the rest. That needs memory for traces in flight, a time limit for ones that never finish, and all the spans of one trace reaching the same collector. I record the sampling rate on each kept trace so that counts can be corrected.

**Follow-ups**

- What does it cost compared with sampling at the start?
- The collector restarts. What is lost?

**Red flags**

- Raises the rate to 100 percent without asking the cost.
- Computes error rates from the sampled traces unweighted.

</details>

### Collect a fair set of real conversations each week to evaluate a model, without keeping them all. (staff)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** A reservoir per week and per group that matters, such as language or feature, so that small groups appear. Personal data is removed before anything is stored, and what may be kept and for how long is agreed first. I store the number seen in each group, so that a score can be weighted back to real traffic. The set for a week is then frozen, so two models are compared on the same items. If repeats must not fill the set, remove them before sampling and count distinct questions. The score then describes distinct questions, not traffic.

**Follow-ups**

- A user asks for their data to be deleted.
- How large should each group be?

**Red flags**

- Takes the newest conversations.
- Stores everything and samples later without saying why that is allowed.

</details>

## Practise

**Exercise.** Write `sample(items, k, draws)`, using the random numbers handed to you. The last test sends 200,000 items and keeps 20,000.

Then write `pickWeighted(weights, draw)`: choose a position in proportion to its weight.

<div class="lesson-step" data-step="write"></div>

<div class="lesson-step" data-step="twist"></div>

**Expected result.** Every test passes in both boxes.

The same rule samples traces, log lines and rows for review, and keeps a fair set of examples from traffic for testing a model.

### Further problems

Five more on the same pattern, from a first interview to a staff one. Open one and write it in your browser.

<div class="lesson-step" data-step="ladder"></div>

<div class="lesson-static">

#### Keep one of a stream (junior)

Keep one item from a stream, each with the same chance. draws holds one random number from 0 up to 1 for each item. Item number n, counting from 1, replaces the kept one when its number is below 1 divided by n. Return the item kept, or null for an empty stream.

<details>
<summary>One solution</summary>

```js
function keepOne(items, draws) {
  let kept = null;
  let seen = 0;
  for (const item of items) {
    seen += 1;
    if (draws[seen - 1] < 1 / seen) kept = item;
  }
  return kept;
}
```

</details>

#### A sample of the failures only (mid)

requests is a stream of objects with a status and an id. Keep a fair sample of k of those with a status of 500 or more. draws holds one random number for each failure after the first k: for failure number n, take the number times n, rounded down, and if that place is below k, the failure replaces what is there. Return the ids kept, in their places.

<details>
<summary>One solution</summary>

```js
function sampleErrors(requests, k, draws) {
  const kept = [];
  let seen = 0;
  let used = 0;
  for (const request of requests) {
    if (request.status < 500) continue;
    seen += 1;
    if (kept.length < k) kept.push(request.id);
    else {
      const place = Math.floor(draws[used++] * seen);
      if (place < k) kept[place] = request.id;
    }
  }
  return kept;
}
```

</details>

#### A few from every route (mid)

requests is a stream of objects with a route and an id. Keep a fair sample of up to k ids for each route, so that a quiet route is not drowned by a busy one. draws[i] is the random number for request i: once a route has k, take the number times how many that route has seen, rounded down, and replace that place if it is below k. Return an object from route to ids.

<details>
<summary>One solution</summary>

```js
function samplePerRoute(requests, k, draws) {
  const routes = new Map();
  requests.forEach(({ route, id }, i) => {
    if (!routes.has(route)) routes.set(route, { seen: 0, kept: [] });
    const sample = routes.get(route);
    sample.seen += 1;
    if (sample.kept.length < k) sample.kept.push(id);
    else {
      const place = Math.floor(draws[i] * sample.seen);
      if (place < k) sample.kept[place] = id;
    }
  });
  return Object.fromEntries([...routes].map(([route, { kept }]) => [route, kept]));
}
```

</details>

#### Pick by weight in one pass (senior)

weights is a stream of numbers, none below zero. Choose one position with chance in proportion to its weight, reading the stream once and not knowing the total. draws[i] is the random number for position i: it becomes the choice when the number is below its weight divided by the sum of weights so far. Return the position, or -1 when every weight is zero.

<details>
<summary>One solution</summary>

```js
function pickWeighted(weights, draws) {
  let total = 0;
  let chosen = -1;
  for (let i = 0; i < weights.length; i += 1) {
    if (weights[i] === 0) continue; // Never chosen, and 0 / 0 is avoided.
    total += weights[i];
    if (draws[i] < weights[i] / total) chosen = i;
  }
  return chosen;
}
```

</details>

#### Join the samples of two servers (staff)

Two servers each keep a fair sample of what they saw. Each argument is { seen, kept }: how many items the server saw, and its sample, which holds min(k, seen) items. Return a fair sample of k from both streams together. Fill one place at a time with two numbers from draws: the first picks server a when it is below a.seen divided by the sum of both seen counts, the second picks which of that server’s remaining items (the number times how many remain, rounded down). Take the item out, and lower that seen count by one.

<details>
<summary>One solution</summary>

```js
function mergeSamples(a, b, k, draws) {
  const sides = [a, b].map(({ seen, kept }) => ({ seen, left: [...kept] }));
  const out = [];
  let used = 0;
  while (out.length < k && sides[0].seen + sides[1].seen > 0) {
    const [first, second] = sides;
    const side = draws[used++] < first.seen / (first.seen + second.seen) ? first : second;
    // Any remaining item, not the next one: the places of a sample are not in random order.
    out.push(...side.left.splice(Math.floor(draws[used++] * side.left.length), 1));
    side.seen -= 1;
  }
  return out;
}
```

</details>

</div>
