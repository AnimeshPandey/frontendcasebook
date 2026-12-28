---
title: "The monotonic stack"
description: "Answer next greater or smaller questions in one pass by keeping only the items that can still matter, and get ties and counting right."
order: 17
checked: 2026-12-28
sources:
  - name: "NIST: stack"
    url: https://xlinux.nist.gov/dads/HTML/stack.html
  - name: "MDN: Array.prototype.pop"
    url: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/pop
related:
  - coding/sliding-window
  - coding/top-k
  - coding/intervals
---

## In brief

"How long until a warmer day", "the next higher price" and "how far back was it lower" are one question. A nested loop answers it slowly. A stack that holds only the items still waiting answers it in one pass.

## How it works

- **Keep the unanswered items** on a stack, as positions.
- **Keep them ordered.** Their values never rise from bottom to top, because a larger newcomer removes the smaller ones first.
- **A new item answers** every smaller item on top of the stack. Pop each and record the distance.
- **Then push the newcomer.** It now waits.
- **What is left** at the end has no answer.
- **Count the work.** Each position is pushed once and popped at most once, so the whole pass is linear, although there is a loop inside a loop.
- **Flip the comparison** for next smaller, and walk backwards for previous.

Save this as `warmer.mjs`.

```js
// For each day, how many days until a warmer one? 0 means never.
const slow = (temps) =>
  temps.map((value, i) => {
    const j = temps.findIndex((other, k) => k > i && other > value);
    return j < 0 ? 0 : j - i;
  });

function quick(temps) {
  const wait = new Array(temps.length).fill(0);
  const waiting = []; // days with no warmer day yet: their temperatures never rise
  let moves = 0;
  temps.forEach((value, i) => {
    while (waiting.length && temps[waiting.at(-1)] < value) {
      const day = waiting.pop();
      wait[day] = i - day;
      moves++;
    }
    waiting.push(i);
    moves++;
  });
  return { wait, moves };
}

const temps = [73, 74, 75, 71, 69, 72, 76, 73];
console.log(quick(temps).wait.join(' '));

let seed = 3;
const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
for (let run = 0; run < 2000; run++) {
  const list = Array.from({ length: random(12) }, () => random(5));
  const { wait, moves } = quick(list);
  if (wait.join() !== slow(list).join()) throw new Error(`wrong for ${list}`);
  if (moves > 2 * list.length) throw new Error('too many moves');
}
console.log('matched the slow version on 2000 lists, with at most 2 moves per day');
```

It prints:

```text
1 1 4 2 1 1 0 0
matched the slow version on 2000 lists, with at most 2 moves per day
```



## Where it breaks in production

- **Ties.** "Warmer" means strictly higher. Using `<=` answers with an equal day.
- **Storing values instead of positions** loses the distance.
- **An example with no repeats** passes while ties are wrong.
- **Data that arrives out of order** breaks the whole idea, which assumes one pass in time order.
- **A stack that only grows,** for a long falling series, holds every item.

## Trade-offs

| Choice | Gain | Cost |
|---|---|---|
| Nested loop | Obvious, no extra memory | Quadratic on long falling or flat runs |
| Monotonic stack | One pass | Memory up to the input size |
| Sorted structure | Handles insertions anywhere | More code and a log factor |
| Precomputed tables | Fast repeated range queries | Built in advance |

## Interview questions

### For each price, find the next higher one. (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Walk left to right with a stack of positions whose next higher price is unknown. While the new price beats the one on top, pop and record it. Push the new position. Say why each position moves at most twice.

**Follow-ups**

- How do you find the previous higher price?
- What about a circular list?

**Red flags**

- Claiming quadratic time because of the inner loop
- Pushing values when distances are needed

</details>

### How do you test this solution? (mid)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** Write the obvious quadratic version and compare both on many short random lists with few distinct values, so ties appear often. Add empty, rising, falling and all equal inputs.

**Follow-ups**

- Why few distinct values?
- What property can you assert about the work?

**Red flags**

- One hand written example
- No ties in the tests

</details>

### The data is a live stream. What changes? (senior)

<details>
<summary>Strong answer, follow-ups and red flags</summary>

**Strong answer.** The same stack works as items arrive, and answers are emitted when popped. Decide what to do with items still waiting when the window of interest ends, bound the memory, and handle late events before they reach this step.

**Follow-ups**

- How do you bound the stack?
- What if events arrive late?

**Red flags**

- Recomputing from the start on each event
- Ignoring memory growth

</details>

## Practise

**Exercise.** In `warmer.mjs`, change `temps[waiting.at(-1)] < value` to `<=`.

**Expected result.** The first line prints the same, because the two days at 73 are never waiting at the same time. The random test then stops with "wrong for" and a list with equal values.
